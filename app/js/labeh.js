// 🔬 v228.79 B1 은호 · 연구소장 (매매는 절대 안 바꿈 · 합격한 규칙도 자동으로 안 삼 · 대표님이 읽고 나중에 연결)
//  ① 🧭 놓친 급등 탐색 (코드 · AI 0원 · 30분마다): 이미 받는 1분 전체 시세(engine.polls)에서 60분 안에 4%↑ 오른 코인 중 우리가 안 들고 있던 것
//     → 놓친 급등 진단(surgediag) 기록에서 그 코인을 막은 곳(못 봄 · 문턱 · 회의가 거름 · 바빠서 · 기다리다 …)을 찾아 '놓친 이유' 셈 (7일)
//  ② 🔬 실험 (코드 + Haiku · 매일 02:30 한국): Haiku(claude-haiku-5-5 · effort high · 깊게 생각 · 출력 1,500 토큰 · 하루 300원 넘으면 절대 안 부름)
//     가 놓친 이유 표 + 💸 돈 먹는 장치를 보고 간단한 규칙 3개까지 아래 DSL(JSON)로 냄
//     → 코드가 DSL 검사 → 저장된 5분봉(30일 · 30코인)에 비용(수수료 0.04% · 미끄러짐 0.05% 한쪽씩) 넣어 다시 걸기
//     → 앞 60% 로 보고 뒤 40% 로 검증 (워크포워드) · 같은 1시간 신호는 한 묶음 · 검증 쪽 묶음 30↑ · 평균 > 0 · t > 1.5 → '연구 합격' (📋 판 · 자동 매매 없음)
//  ③ 💡 아이디어 수첩 (☁️ 서버 페이지만 · 1분마다): 대표님이 봇에게 '아이디어 …' 또는 '💡 …' → 설정한 채팅 ID 에서 온 것만
//     → Haiku 가 같은 DSL 로 → 같은 다시 걸기 → 텔레그램 답 (n · 평균 · t · 합격/불합격) · 하루 20개까지
//  DSL: { name, when: [{ f, op, v }] (1~4개 · 모두 참이면 신호), stop %, target %, hold 분 }
//   f: ch5·ch15·ch60 (5·15·60분 변화 %) · vr (이 5분 거래대금 ÷ 지난 1시간 5분 평균) · rsi (14 · 5분봉) · spr (호가 차이 % · 과거 봉엔 기록이 없어 0.15 로 봄)
//      · btc60 (BTC 60분 변화 %) · hour (한국 시 0~23) · op: > >= < <=
//   신호는 닫힌 5분봉에서 · 다음 봉 시가에 삼 · 봉 안에서 손절·목표 둘 다 닿으면 손절 먼저 · hold 분 지나면 종가에 팖
import { load, save } from './store.js';
import { TG, tgTok, tgReady, tgSend } from './notify.js';
import { budgetOut } from './dainplan.js';
import { aiSideOut } from './risk.js';
import { CAT } from './surgediag.js';
import { setLabStatus, labStats, labAt, labKst, LAB_OFF } from './lab.js';

export const EH = Object.freeze({
  key: 'labEhSt', who: 'LAB_EH', model: 'claude-haiku-5-5', effort: 'high', maxTokens: 1500, capKRW: 300, estKRW: 20, timeoutMs: 120e3,
  scanMs: 30 * 60e3, upPct: 4, winMin: 60, minCover: 30, coolMin: 60, keepMiss: 300, missDays: 7,
  expHm: 2 * 60 + 30, maxIdeas: 3, ideaCap: 20, pollMs: 60e3, oldMsgMs: 10 * 60e3, perPoll: 3, findMs: 5 * 60e3,
  days: 30, coins: 30, serMs: 60 * 60e3, fee: 0.04, slip: 0.05, split: 0.6, minN: 30, tPass: 1.5, keepPass: 20, keepIdeas: 20, sprDef: 0.15, loopMs: 60e3,
});
const fin = Number.isFinite;
const r2 = x => (fin(+x) ? +(+x).toFixed(2) : 0);
export const ehMode = cfg => (cfg?.labEh === 'off' ? 'off' : 'on');
export const EH_RT = +((EH.fee + EH.slip) * 2).toFixed(2);

// ── DSL
export const EH_F = Object.freeze({ ch5: [-30, 30], ch15: [-30, 30], ch60: [-30, 30], vr: [0, 50], rsi: [0, 100], spr: [0, 5], btc60: [-20, 20], hour: [0, 23] });
export const EH_OP = Object.freeze(['>', '>=', '<', '<=']);
export const EH_KO = Object.freeze({ ch5: '5분 변화%', ch15: '15분 변화%', ch60: '60분 변화%', vr: '거래대금 배수', rsi: 'RSI', spr: '호가 차이%', btc60: 'BTC 60분%', hour: '시각' });
// 검사: 모르는 칸·틀린 모양·범위 밖이면 거절 → { ok, rule?, why? }
export function ehValid(x) {
  const no = why => ({ ok: false, why });
  if (!x || typeof x !== 'object' || Array.isArray(x)) return no('규칙이 아님');
  const keys = Object.keys(x), allow = new Set(['name', 'when', 'stop', 'target', 'hold', 'why']);
  if (keys.some(k => !allow.has(k))) return no(`모르는 칸 ${keys.find(k => !allow.has(k))}`);
  if (!Array.isArray(x.when) || x.when.length < 1 || x.when.length > 4) return no('조건은 1~4개');
  const when = [];
  for (const c of x.when) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return no('조건 모양이 틀림');
    if (Object.keys(c).some(k => !['f', 'op', 'v'].includes(k))) return no('조건에 모르는 칸');
    if (!Object.hasOwn(EH_F, c.f)) return no(`모르는 값 ${String(c.f).slice(0, 12)}`);
    if (!EH_OP.includes(c.op)) return no(`모르는 비교 ${String(c.op).slice(0, 4)}`);
    if (typeof c.v !== 'number' || !fin(c.v)) return no('기준이 숫자가 아님');
    const [lo, hi] = EH_F[c.f]; if (c.v < lo || c.v > hi) return no(`${c.f} 기준 ${c.v} 가 범위(${lo}~${hi}) 밖`);
    when.push({ f: c.f, op: c.op, v: +c.v.toFixed(4) });
  }
  const num = (v, lo, hi, k) => (typeof v === 'number' && fin(v) && v >= lo && v <= hi ? null : `${k} 는 ${lo}~${hi}`);
  const bad = num(x.stop, 0.3, 5, 'stop') || num(x.target, 0.3, 15, 'target') || num(x.hold, 5, 240, 'hold');
  if (bad) return no(bad);
  const name = String(x.name ?? '').replace(/[<>\n\r]/g, ' ').trim().slice(0, 30) || '이름 없음';
  return { ok: true, rule: { name, when, stop: +x.stop.toFixed(2), target: +x.target.toFixed(2), hold: Math.round(x.hold / 5) * 5 || 5 } };
}
export const ehRuleText = r => `${r.when.map(c => `${c.f}${c.op}${c.v}`).join(' & ')} → 손절 ${r.stop}% · 목표 ${r.target}% · ${r.hold}분`;
const COND = { type: 'object', properties: { f: { type: 'string', enum: Object.keys(EH_F) }, op: { type: 'string', enum: [...EH_OP] }, v: { type: 'number' } }, required: ['f', 'op', 'v'], additionalProperties: false };
const RULE = { type: 'object', properties: { name: { type: 'string' }, when: { type: 'array', items: COND }, stop: { type: 'number' }, target: { type: 'number' }, hold: { type: 'number' }, why: { type: 'string' } }, required: ['name', 'when', 'stop', 'target', 'hold', 'why'], additionalProperties: false };
export const EH_SCHEMA_IDEAS = Object.freeze({ type: 'object', properties: { ideas: { type: 'array', items: RULE } }, required: ['ideas'], additionalProperties: false });
export const EH_SCHEMA_ONE = Object.freeze({ type: 'object', properties: { ok: { type: 'boolean' }, rule: RULE, note: { type: 'string' } }, required: ['ok', 'rule', 'note'], additionalProperties: false });
const DSL_DOC = `규칙 DSL (JSON): { "name": 짧은 이름, "when": [{ "f": 값, "op": ">"|">="|"<"|"<=", "v": 숫자 }] (1~4개 · 모두 참이면 신호), "stop": 손절 % (0.3~5), "target": 목표 % (0.3~15), "hold": 최대 보유 분 (5~240), "why": 한 줄 근거 }
값 f: ch5·ch15·ch60 (닫힌 5분봉 기준 5·15·60분 변화 %, −30~30) · vr (이 5분 거래대금 ÷ 지난 1시간 5분 평균, 0~50) · rsi (14, 5분봉, 0~100) · spr (호가 차이 %, 0~5 · 과거 봉엔 기록이 없어 0.15로 봄) · btc60 (BTC 60분 변화 %, −20~20) · hour (한국 시 0~23)
매수는 신호 다음 5분봉 시가 · 비용 왕복 ${EH_RT}% 를 뺌 · 같은 1시간 신호는 한 묶음으로 셈 · 단순할수록 좋음 (과최적화 금지)`;

// ── 5분봉 특징 (순수) · S = { t:[분], o,h,l,c,v } · btcIdx: Map(분 → BTC 종가 배열 자리)
export function ehRsi(c, n = 14) {
  const out = new Array(c.length).fill(NaN); if (c.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n; out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  return out;
}
export function ehFeat(S, i, rsi, btc = null) {
  if (i < 12) return null;
  const c = S.c, ch = k => (c[i - k] > 0 ? (c[i] / c[i - k] - 1) * 100 : NaN);
  let vs = 0; for (let k = i - 12; k < i; k++) vs += (+S.v[k] || 0) * c[k];
  const vr = vs > 0 ? (+S.v[i] || 0) * c[i] / (vs / 12) : 0;
  let b60 = 0;
  if (btc) { const j = btc.idx.get(S.t[i]); if (j != null && j >= 12 && btc.c[j - 12] > 0) b60 = (btc.c[j] / btc.c[j - 12] - 1) * 100; }
  return { ch5: ch(1), ch15: ch(3), ch60: ch(12), vr, rsi: rsi[i], spr: EH.sprDef, btc60: b60, hour: labKst((S.t[i] + 5) * 60e3).min / 60 | 0 };
}
const cmp = (a, op, b) => (op === '>' ? a > b : op === '>=' ? a >= b : op === '<' ? a < b : a <= b);
export const ehMatch = (rule, f) => !!f && rule.when.every(c => fin(f[c.f]) && cmp(f[c.f], c.op, c.v));
// 한 코인 다시 걸기 → [{ t(ms), v(%) }] (한 번 사면 판 뒤 + 60분까지 같은 코인 신호 안 받음)
export function ehWalk(rule, S, btc = null, rt = EH_RT) {
  const n = S?.n ?? S?.c?.length ?? 0, out = []; if (n < 20) return out;
  const rsi = ehRsi(Array.from(S.c)); let free = 0;
  for (let i = 12; i < n - 1; i++) {
    if (i < free) continue;
    if (!ehMatch(rule, ehFeat(S, i, rsi, btc))) continue;
    const ep = +S.o[i + 1]; if (!(ep > 0)) continue;
    const stop = ep * (1 - rule.stop / 100), tgt = ep * (1 + rule.target / 100), bars = Math.max(1, Math.round(rule.hold / 5));
    let px = null, k = i + 1;
    for (; k < n && k <= i + bars; k++) { if (S.l[k] <= stop) { px = stop; break; } if (S.h[k] >= tgt) { px = tgt; break; } }
    if (px == null) { k = Math.min(n - 1, i + bars); px = +S.c[k]; }
    out.push({ t: (+S.t[i] + 5) * 60e3, v: (px / ep - 1) * 100 - rt });
    free = k + 12;
  }
  return out;
}
// 여러 코인 → 같은 1시간 묶음 평균 → 앞 60% / 뒤 40%
export function ehReplay(rule, list, btc = null, { split = EH.split, rt = EH_RT } = {}) {
  const rows = []; for (const S of list || []) rows.push(...ehWalk(rule, S, btc, rt));
  const hr = new Map(); for (const r of rows) { const k = Math.floor(r.t / 3600e3); const a = hr.get(k) || []; a.push(r.v); hr.set(k, a); }
  const cl = [...hr].sort((a, b) => a[0] - b[0]).map(([k, a]) => ({ t: k * 3600e3, v: a.reduce((s, x) => s + x, 0) / a.length }));
  if (!cl.length) return { n: 0, sig: 0, is: { n: 0, mean: 0, t: 0 }, oos: { n: 0, mean: 0, t: 0 }, pass: false };
  const t0 = cl[0].t, t1 = cl[cl.length - 1].t, cut = t0 + (t1 - t0) * split;
  const st = a => { const s = labStats(a.map(x => x.v)); return { n: s.n, mean: r2(s.mean), t: r2(s.t) }; };
  const is = st(cl.filter(x => x.t <= cut)), oos = st(cl.filter(x => x.t > cut));
  return { n: cl.length, sig: rows.length, is, oos, pass: oos.n >= EH.minN && oos.mean > 0 && oos.t > EH.tPass };
}
export const ehVerdict = r => (r?.pass ? '합격' : '불합격');

// ── ① 놓친 급등 (순수) · h: engine.polls [{ at, px }] · skip(m): 들고 있었거나 산 코인
export function ehScan(h, now = Date.now(), skip = () => false, P = EH) {
  const win = (h || []).filter(p => p && now - p.at <= (P.winMin + 1) * 60e3);
  if (win.length < 2 || win[win.length - 1].at - win[0].at < P.minCover * 60e3) return [];
  const out = [];
  for (const m of Object.keys(win[win.length - 1].px || {})) {
    let lo = Infinity, t0 = 0, best = 0, b = null;
    for (const p of win) { const x = +p.px?.[m]; if (!(x > 0)) continue; if (x < lo) { lo = x; t0 = p.at; } const up = (x / lo - 1) * 100; if (up > best) { best = up; b = { t0, t1: p.at }; } }
    if (best >= P.upPct && b && !skip(m, b.t0)) out.push({ m, up: r2(best), t0: b.t0, t1: b.t1 });
  }
  return out.sort((a, b) => b.up - a.up).slice(0, 10);
}
// 놓친 이유: 놓친 급등 진단 기록(surgeLog · c)에서 그 코인 · 그 시간 · 없으면 '못 봄 (기록 없음)'
//  🔧 진단은 급등 끝(t1) 65분 뒤에야 나눔 → 훑을 때는 아직 없음: now 를 주면 '아직 모름'(null)을 돌려주고 나중에 다시 채움 (ehFill)
export const EH_NOSEE = '못 봄 (기록 없음)', EH_WAIT = '확인 중';
export const EH_FILL = Object.freeze({ minMs: 70 * 60e3, noneMs: 2 * 3600e3, maxMs: 17 * 3600e3 });
const ehNear = (x, ev) => x && x.m === ev.m && +x.t1 >= ev.t0 - 10 * 60e3 && +x.t1 <= ev.t1 + 5 * 60e3;
export function ehWhy(ev, log = [], now = null) {
  const L = Array.isArray(log) ? log : [];
  const e = L.filter(x => ehNear(x, ev) && x.c).sort((a, b) => a.t1 - b.t1)[0];
  if (e) return CAT[e.c] || String(e.c);
  if (now == null) return EH_NOSEE;
  const age = now - +ev.t1;
  if (!(age >= EH_FILL.minMs)) return null; // 진단이 아직 안 나눔
  if (age >= EH_FILL.maxMs) return EH_NOSEE; // 진단이 끝내 안 나눔
  return L.some(x => ehNear(x, ev)) || age < EH_FILL.noneMs ? null : EH_NOSEE; // 나눌 기록이 남아 있으면 더 기다림 · 2시간 지나도 기록이 없으면 못 봄
}
// 아직 모르는 놓친 이유를 진단 기록에서 채움 → 바뀐 수
export function ehFill(miss, log = [], now = Date.now()) {
  let n = 0;
  for (const x of Array.isArray(miss) ? miss : []) {
    if (!x || x.why != null) continue;
    if (!(+x.t0 > 0 && +x.t1 > 0)) { x.why = EH_NOSEE; n++; continue; }
    const w = ehWhy(x, log, now); if (w != null) { x.why = w; n++; }
  }
  return n;
}
export function ehTally(miss, now = Date.now(), days = EH.missDays) {
  const c = {}; let n = 0;
  for (const x of Array.isArray(miss) ? miss : []) if (x && now - +x.at <= days * 864e5) { const w = x.why ?? EH_WAIT; c[w] = (c[w] || 0) + 1; n++; }
  return { n, why: Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6) };
}

// ── 저장
export function ehLoad() { try { const v = load(EH.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const ehSave = v => { try { save(EH.key, v); } catch { /* 기록만 */ } return v; };
export function ehCost(now = Date.now()) { try { return +load('aicost', {})?.[labKst(now).day]?.[EH.who] || 0; } catch { return 0; } }
// 안 부를 이유 ('' 이면 부름)
export function ehSkip(eng, now = Date.now(), cost = ehCost(now)) {
  const cfg = eng?.cfg || {}, day = eng?.st?.day || {};
  if (ehMode(cfg) === 'off') return '꺼짐';
  if (!eng?.llm?.ready) return 'AI 키 없음';
  if (cost + EH.estKRW > EH.capKRW) return `오늘 ${EH.capKRW}원 다 씀`;
  try { if (budgetOut(day, cfg)) return 'AI 하루 예산 다 씀'; if (aiSideOut(day, cfg)) return '곁 일 몫 다 씀'; } catch { /* 그대로 */ }
  return '';
}
// Haiku 부르기 (기존 Claude 길 · 장부 LAB_EH)
export async function ehAsk(eng, { system, user, schema }) {
  const r = await eng.llm.ask({ system, user, schema, model: EH.model, effort: EH.effort, think: 'adaptive', maxTokens: EH.maxTokens, who: EH.who, bill: EH.who, side: true, timeoutMs: EH.timeoutMs });
  return r?.json ?? null;
}

// 저장 5분봉 (30일 · 30코인 · BTC) · 1시간 기억
export async function ehSeries(eng, now = Date.now()) {
  const m0 = eng.__ehSer; if (m0 && now - m0.at < EH.serMs) return m0;
  const cc = eng?.yrCache, from = Math.floor((now - EH.days * 864e5) / 60e3), list = []; let btc = null;
  if (cc) {
    try {
      if ((await cc.init()) !== false) {
        const ms = Object.keys(cc.idx || {}).map(k => k.split('|')).filter(([m, u]) => +u === 5 && /^KRW-/.test(m)).map(([m]) => m);
        const want = [...new Set(['KRW-BTC', ...ms])].slice(0, EH.coins + 1);
        for (const m of want) {
          const S = await cc.load(m, 5, now, false); if (!S?.n) continue;
          let a = 0; while (a < S.n && S.t[a] < from) a++;
          const sub = k => Array.from(S[k] || []).slice(a); const X = { m, t: sub('t'), o: sub('o'), h: sub('h'), l: sub('l'), c: sub('c'), v: sub('v') }; X.n = X.t.length;
          if (X.n < 50) continue;
          if (m === 'KRW-BTC') btc = { c: X.c, idx: new Map(X.t.map((t, i) => [t, i])) };
          list.push(X);
          await new Promise(r => setTimeout(r, 0)); // 틱을 막지 않음
        }
      }
    } catch { /* 있는 만큼 */ }
  }
  return (eng.__ehSer = { at: now, list, btc });
}

// ── ② 밤 실험
export function ehPrompt(tally, bad = []) {
  return {
    system: `당신은 B1 연구소장 은호입니다. 빗썸 원화 코인 단타 앱이 놓친 급등과 손해 나는 장치를 보고, 과거 5분봉에서 검증할 간단한 매수 규칙을 최대 ${EH.maxIdeas}개 냅니다. 규칙은 바로 매매하지 않고 코드가 과거 30일 봉으로 시험만 합니다. 숫자를 지어내지 말고 아래 DSL 로만 답하세요.\n${DSL_DOC}`,
    user: `최근 7일 놓친 급등 ${tally.n}건 · 놓친 이유: ${tally.why.map(([w, n]) => `${w} ${n}`).join(' · ') || '없음'}\n💸 돈 먹는 장치: ${bad.join(' · ') || '없음'}\n규칙 ${EH.maxIdeas}개까지 (서로 다르게 · 조건 1~4개).`,
  };
}
export async function ehExperiment(eng, now = Date.now(), { ask = ehAsk, series = ehSeries, bad = [] } = {}) {
  const v = ehLoad(), why = ehSkip(eng, now);
  if (why) { v.exp = { at: now, skip: why, ideas: [] }; ehSave(v); return v.exp; }
  const tally = ehTally(v.miss, now);
  let j = null; try { j = await ask(eng, { ...ehPrompt(tally, bad), schema: EH_SCHEMA_IDEAS }); } catch (e) { v.exp = { at: now, skip: `AI 실패: ${String(e?.message || e).slice(0, 40)}`, ideas: [] }; ehSave(v); return v.exp; }
  const raw = Array.isArray(j?.ideas) ? j.ideas.slice(0, EH.maxIdeas) : [];
  const ser = await series(eng, now), out = [];
  for (const x of raw) {
    const ok = ehValid(x);
    if (!ok.ok) { out.push({ name: String(x?.name || '?').slice(0, 30), bad: ok.why }); continue; }
    const r = ehReplay(ok.rule, ser.list, ser.btc);
    out.push({ name: ok.rule.name, rule: ok.rule, n: r.n, is: r.is, oos: r.oos, pass: r.pass ? 1 : 0 });
  }
  const w = ehLoad();
  w.exp = { at: now, ideas: out.map(o => ({ name: o.name, ...(o.bad ? { bad: o.bad } : { oos: o.oos, pass: o.pass }) })), coins: ser.list.length, cost: Math.round(ehCost(now)) };
  w.pass = [...(w.pass || []), ...out.filter(o => o.pass).map(o => ({ at: now, name: o.name, rule: o.rule, is: o.is, oos: o.oos }))].slice(-EH.keepPass);
  ehSave(w);
  return w.exp;
}

// ── ③ 💡 아이디어 수첩 (텔레그램 getUpdates · api.telegram.org 만 · 토큰은 주소에만)
let F = (...a) => globalThis.fetch(...a);
export const ehDeps = o => { if (o?.fetch) F = o.fetch; };
export const ehIdeaText = t => { const s = String(t || '').trim(); const m = s.match(/^(?:💡|아이디어)\s*[:：-]?\s*([\s\S]*)$/u); return m ? m[1].trim().slice(0, 500) : null; };
//  🔧 한 번에 max 개 아이디어까지만 · 그 뒤 업데이트는 순번을 안 넘겨 다음 분에 다시 받음 (말없이 버리지 않음) · 10분 넘은 것은 매번 건너뜀
export async function ehPoll(cfg, v, now = Date.now(), max = EH.perPoll) {
  const tok = tgTok(cfg?.tgToken); if (!tok || !tgReady(cfg)) return [];
  const chat = String(cfg.tgChat).trim(), first = !fin(+v.off);
  let j = null;
  try {
    const r = await F(`${TG.api}/bot${tok}/getUpdates`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(first ? {} : { offset: +v.off }), limit: 20, timeout: 0, allowed_updates: ['message'] }), cache: 'no-store', referrerPolicy: 'no-referrer' });
    j = await r.json();
  } catch { return []; }
  if (!j?.ok || !Array.isArray(j.result)) return [];
  const out = [];
  for (const u of [...j.result].sort((a, b) => (+a?.update_id || 0) - (+b?.update_id || 0))) {
    const m = u?.message, mine = m && String(m.chat?.id) === chat; // 설정한 채팅에서 온 것만
    const t = mine && now - (+m.date || 0) * 1e3 <= EH.oldMsgMs ? ehIdeaText(m.text) : null; // 10분 넘은 것은 건너뜀 (처음이든 아니든)
    if (t && out.length >= max) break; // 이 분 몫 다 참 → 여기부터는 다음 분에
    if (fin(+u?.update_id)) v.off = Math.max(+v.off || 0, +u.update_id + 1);
    if (t) out.push({ id: +u.update_id, text: t });
  }
  return out;
}
// ⚙ '채팅 찾기' 누른 시각 (main.js 가 같은 페이지 버튼에 붙임 · 메모리만)
export const ehFindMark = (t = Date.now()) => { globalThis.__ptTgFindAt = t; };
export const ehFinding = (now = Date.now()) => now - (+globalThis.__ptTgFindAt || 0) < EH.findMs;
export async function ehIdea(eng, idea, now = Date.now(), { ask = ehAsk, series = ehSeries, send = tgSend } = {}) {
  const cfg = eng?.cfg || {}, v = ehLoad(), d = labKst(now).day;
  if (v.ideaDay !== d) { v.ideaDay = d; v.ideaN = 0; }
  const reply = t => { try { send(t, `eh:i:${idea.id}`, cfg); } catch { /* 알림만 */ } };
  if (v.ideaN >= EH.ideaCap) { ehSave(v); reply(`💡 은호: 오늘 아이디어 ${EH.ideaCap}개를 다 받았어요. 내일 다시 보내 주세요.`); return { skip: 'cap' }; }
  const why = ehSkip(eng, now);
  if (why) { ehSave(v); reply(`💡 은호: 지금은 못 봐요 (${why}).`); return { skip: why }; }
  v.ideaN++; ehSave(v);
  let j = null;
  try { j = await ask(eng, { system: `당신은 B1 연구소장 은호입니다. 대표님이 보낸 매매 아이디어를 아래 DSL 규칙 하나로 정확히 옮깁니다. 옮길 수 없으면 ok=false 와 note 에 이유. 지어내지 말 것.\n${DSL_DOC}`, user: `대표님 아이디어: ${idea.text}`, schema: EH_SCHEMA_ONE }); } catch (e) { j = null; }
  const ok = j?.ok ? ehValid(j.rule) : { ok: false, why: String(j?.note || 'AI 답 없음').slice(0, 60) };
  let res;
  if (!ok.ok) res = { at: now, txt: idea.text.slice(0, 60), bad: ok.why };
  else { const ser = await series(eng, now), r = ehReplay(ok.rule, ser.list, ser.btc); res = { at: now, txt: idea.text.slice(0, 60), name: ok.rule.name, rule: ok.rule, oos: r.oos, n: r.n, pass: r.pass ? 1 : 0, coins: ser.list.length }; }
  const w = ehLoad(); w.ideas = [...(w.ideas || []), res].slice(-EH.keepIdeas);
  if (res.pass) w.pass = [...(w.pass || []), { at: now, name: `💡 ${res.name}`, rule: res.rule, oos: res.oos, owner: 1 }].slice(-EH.keepPass);
  ehSave(w);
  reply(res.bad ? `💡 은호: "${res.txt}" → 규칙으로 못 옮겼어요 (${res.bad})` : `💡 은호: "${res.txt}"\n규칙: ${ehRuleText(res.rule)}\n과거 ${EH.days}일 ${res.coins}코인 검증(뒤 40%): n ${res.oos.n} · 평균 ${res.oos.mean}% · t ${res.oos.t} → ${res.pass ? '✅ 합격 (연구 합격에 넣음 · 자동 매매 안 함)' : '❌ 불합격'}`);
  return res;
}

// ── 1분마다 (서버 페이지 · 서버 없는 폰 · 수첩은 서버 페이지만)
export async function ehTick(eng, { now = Date.now(), srv = false, trades = [], bad = () => [], ask = ehAsk, series = ehSeries, send = tgSend } = {}) {
  const cfg = eng?.cfg || {};
  if (ehMode(cfg) === 'off') { setLabStatus('lead', 'off', LAB_OFF); return null; }
  let v = ehLoad();
  // ① 30분마다 놓친 급등
  if (now - (+v.scanAt || 0) >= EH.scanMs && Array.isArray(eng?.polls) && eng.polls.length) {
    const held = new Set((eng.st?.positions || []).map(p => p.market)), seen = v.seen && typeof v.seen === 'object' ? v.seen : {};
    const bought = (m, t0) => trades.some(t => t?.market === m && Date.parse(t.opened || t.at) >= t0 - 10 * 60e3);
    const evs = ehScan(eng.polls, now, (m, t0) => held.has(m) || bought(m, t0) || now - (+seen[m] || 0) < EH.coolMin * 60e3);
    v.scanAt = now;
    if (evs.length) {
      for (const e of evs) { seen[e.m] = now; (v.miss ||= []).push({ m: e.m, at: now, up: e.up, t0: e.t0, t1: e.t1, why: null }); } // 이유는 진단이 나눈 뒤 채움 (ehFill)
      v.miss = v.miss.filter(x => now - x.at <= EH.missDays * 864e5).slice(-EH.keepMiss);
    }
    for (const k of Object.keys(seen)) if (now - seen[k] > 3 * 3600e3) delete seen[k];
    v.seen = seen; ehSave(v);
  }
  // ①b 아직 모르는 놓친 이유 채우기 (진단은 급등 65분 뒤 나눔)
  if (Array.isArray(v.miss) && v.miss.some(x => x && x.why == null && now - (+x.t1 || 0) >= EH_FILL.minMs)) {
    let log = []; try { log = load('surgeLog', []); } catch { log = []; }
    if (ehFill(v.miss, log, now)) ehSave(v);
  }
  // ② 02:30 실험
  const ed = labAt(now, EH.expHm, v.expDay || '');
  if (ed && !eng.__ehBusy) {
    v.expDay = ed; ehSave(v);
    eng.__ehBusy = true;
    try { await ehExperiment(eng, now, { ask, series, bad: bad() }); } catch { /* 내일 */ } finally { eng.__ehBusy = false; }
  }
  // ③ 수첩 (서버 페이지만)
  // 🔧 ⚙ '채팅 찾기'를 누른 뒤 5분은 안 받음 (서버가 먼저 받아 가면 채팅 찾기가 빈손)
  if (srv && tgReady(cfg) && !eng.__ehPoll && now - (+eng.__ehPollAt || 0) >= EH.pollMs - 1000 && !ehFinding(now)) {
    eng.__ehPoll = true; eng.__ehPollAt = now;
    try {
      const w = ehLoad(), got = await ehPoll(cfg, w, now); ehSave({ ...ehLoad(), off: w.off });
      for (const idea of got.slice(0, EH.perPoll)) { try { await ehIdea(eng, idea, now, { ask, series, send }); } catch { /* 다음 */ } }
    } catch { /* 다음 분 */ } finally { eng.__ehPoll = false; }
  }
  v = ehLoad();
  const t = ehTally(v.miss, now), np = (v.pass || []).length;
  setLabStatus('lead', 'work', `🟢 근무 중 · 놓친 급등 ${t.n}${np ? ` · 합격 ${np}` : ''}${v.exp?.at ? ` · 실험 ${(v.exp.ideas || []).length}` : ''}`);
  return v;
}
export function ehInstall(eng, { on = () => true, srv = false, trades = () => [], bad = () => [], every = EH.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__ehOn) return false;
  eng.__ehOn = true;
  const go = () => { try { if (on() && !eng.roOn) ehTick(eng, { srv, trades: trades(), bad }).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 20e3);
  return true;
}

// ── 📋 요약 (서버 → 폰)
const hhmm = t => new Date(+t + 9 * 3600e3).toISOString().slice(11, 16);
const oosIn = o => (o && typeof o === 'object' ? { n: Math.round(+o.n || 0), mean: r2(o.mean), t: r2(o.t) } : { n: 0, mean: 0, t: 0 });
export function ehSum(cfg = {}, v = ehLoad(), now = Date.now()) {
  if (ehMode(cfg) === 'off') return { on: 0 };
  const t = ehTally(v.miss, now), d = labKst(now).day;
  return {
    on: 1, scan: +v.scanAt || 0, mn: t.n, mw: t.why.slice(0, 4).map(([w, n]) => [String(w).slice(0, 16), n]),
    exp: v.exp ? { at: +v.exp.at || 0, skip: String(v.exp.skip || '').slice(0, 40), k: (v.exp.ideas || []).length, p: (v.exp.ideas || []).filter(x => x.pass).length } : null,
    pass: (v.pass || []).slice(-3).map(p => ({ name: String(p.name || '').slice(0, 30), oos: oosIn(p.oos) })), np: (v.pass || []).length,
    idn: v.ideaDay === d ? Math.round(+v.ideaN || 0) : 0, cost: Math.round(ehCost(now)),
  };
}
export function ehIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const exp = x.exp && typeof x.exp === 'object' ? { at: +x.exp.at || 0, skip: String(x.exp.skip || '').slice(0, 40), k: Math.round(+x.exp.k || 0), p: Math.round(+x.exp.p || 0) } : null;
  return { on: 1, scan: +x.scan || 0, mn: Math.round(+x.mn || 0), mw: (Array.isArray(x.mw) ? x.mw : []).slice(0, 4).filter(a => Array.isArray(a)).map(([w, n]) => [String(w).slice(0, 16), Math.round(+n || 0)]), exp, pass: (Array.isArray(x.pass) ? x.pass : []).slice(0, 3).map(p => ({ name: String(p?.name || '').slice(0, 30), oos: oosIn(p?.oos) })), np: Math.round(+x.np || 0), idn: Math.round(+x.idn || 0), cost: Math.round(+x.cost || 0) };
}
export function ehLines(x) {
  const v = ehIn(x); if (!v) return [];
  if (!v.on) return ['🔬 은호 연구소: 꺼짐'];
  return [
    `🧭 놓친 급등 (7일 ${v.mn}건${v.scan ? ` · ${hhmm(v.scan)} 훑음` : ''})${v.mw.length ? `: ${v.mw.map(([w, n]) => `${w} ${n}`).join(' · ')}` : ''}`,
    `🔬 연구 합격 ${v.np}개 (자동 매매 안 함)${v.pass.length ? `: ${v.pass.map(p => `${p.name} n${p.oos.n} ${p.oos.mean >= 0 ? '+' : ''}${p.oos.mean}% t${p.oos.t}`).join(' · ')}` : ''}${v.exp ? ` · 실험 ${hhmm(v.exp.at)} ${v.exp.skip ? `쉼 (${v.exp.skip})` : `${v.exp.k}개 중 합격 ${v.exp.p}`}` : ' · 실험 매일 02:30'}`,
    `💡 아이디어 수첩: 오늘 ${v.idn}/${EH.ideaCap} · Haiku 오늘 ${v.cost}원/${EH.capKRW}원`,
  ];
}
export function ehHtml(x, esc = s => String(s)) { try { const L = ehLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
