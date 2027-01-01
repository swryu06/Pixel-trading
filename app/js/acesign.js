// 👔 v228.251 승우 최종 결재 = 코드 (대표님 확정 · AI 0원) — 관문 3개를 모두 지나야 삼, 하나라도 걸리면 거절
//  1 안전: 시완 추격 매수 필터(simgate.js hotWhy · 기대 넘은 차트 자리는 예외 그대로) · 호가 차이 0.25% 이하 · 가까운 두꺼운 매도벽
//  2 합의: 점수 ≥ 기준 · 찬성 3명↑ · 서진(리스크 코드) 기각 아님 · 최근 성적 마이너스인 직원의 + 점수는 ×0.7 만 인정
//     · '마이너스' = 최근 3일, 그 직원이 + 를 준 코인의 평균이 안 준 코인보다 나쁨 (그냥 0 아래로 보면 7명 모두 해당돼 구분이 안 됨)
//     · 🗳 v228.252 (⚙ ksVote · 기본 켬): 헌재가 0점(중립·선물 자료 없음)이면 거절 · 재윤·하준이 둘 다 + 면 평균 점수 1표로만 셈
//       예전 규칙이면 샀을 것(k)도 같이 적어 1시간 뒤 결과를 비교 → 산 것 30건부터 예전 규칙보다 나쁘면 경고 + 되돌리기 검토 표시
//  3 분산: 이미 가진 코인 아님 · 최근 1시간 흐름이 비슷한(상관 0.8↑) 보유 코인이 벌써 2개면 거절
//  크기: 기본 ×1 · 서진 줄이기 ×0.5 (경고 6,000원) · 강한 통과(점수·매수 체결·호가 모두 우위) ×1.2 (plan.up15: 1회 주문 한도는 절대 안 넘음 · risk.js)
//  지킴이: 코드가 결재한 실전 거래(ai.ks)만 셈 → 5연패면 이길 때까지 금액 절반 · 20건부터 1만원당 평균이 +1.4원보다 낮으면 경고 + 되돌리기 검토 표시 (자동으로 안 되돌림)
//  기록: 승인·거절마다 한 줄 + 1시간 뒤 결과(비용 뺀 %) · 예측 확률 p → 나중에 Brier·부트스트랩
//  ⚙ aceSign 'code'(기본) | 'haiku' 예전 승우 · 안 바꾸는 것: 손절선·보유 수·코인별 한도·하루 손실 한도·비상 정지·큰 악재 차단
import { load, save, roWatch } from './store.js';
import { mcOn, mcCfg, MEET_CONFIG } from './meetcode.js';
import { tgRisk } from './notify.js';
import { votesOf, CS_STAFF } from './consensus.js';
import { tnRows } from './tourney.js';
import { hotNow, hourRets, corrOf } from './simgate.js';
import { spBarsOf } from './simpass.js';
import { normCandles } from './ta.js';
import { tfRow, tfAdd } from './talkfix.js';
import { keOn, keOk, keSet, keTick } from './ksease.js'; // 🙋 v228.257
import { mnHold, MN_TAG } from './minho.js'; import { reTag } from './riskexp.js'; /* 🛡 v228.267 */ import { ttMeet, ttKo, ttTick, ftOn } from './twotier.js'; // 🚦 v228.258

export const KS = Object.freeze({ key: 'aceSignLog', keep: 500, n: 20, again: 10, base: 1.4, run: 5, runStep: 2, half: 0.5, minKRW: 6000, everyMs: 30e3, gradeMin: 60, dropMin: 90,
  spread: 0.25, max: 1.2, lead: 1.5, buy1: 60, bidX: 1.5, vn: 30, keepK: 300, badDays: 3, badMin: 30, badK: 0.7, badMs: 600e3, corr: 0.8, same: 2, fetchMax: 12, timeoutMs: 4000 }); // base: 대표님이 정한 비교선 (1만원당 원)
const fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, sg = v => `${v > 0 ? '+' : ''}${v}`;
const KO = { SIM: '시완', NOVA: '기찬', TARO: '민재', DIANA: '재윤', VIBE: '영민', LEVI: '헌재', TAPE: '하준' };
let ENG = null, BM = null; export const ksEng = e => { ENG = e; BM = null; };
export const ksOn = cfg => cfg?.aceSign !== 'haiku' && mcOn(cfg);
// 🚧 v228.261 시완 흔들림 경계(35~40%)는 거르지 않고 6,000원으로 심사 (코드 결재·소액 통과가 켜져 있을 때만 → AI 0원)
export const shSoft = (cfg, g) => !!g && g.p < 40 && ftOn(cfg) && ksOn(cfg);
// ⭐ v228.262 합산 4점 이상 = 분석에서 안 자르고 꼭 심사 (큰 악재·AI 직원이 안 본 줄은 아님) · 차트 자리 없음으로 잘렸을 후보(su4)는 6,000원
export const HI4 = 4, hiPass = (cfg, b) => !!b && !b.ai0 && !b.hv && fin(b.total) && b.total >= HI4 && ftOn(cfg) && ksOn(cfg);
export const ksBook = () => { let v; try { v = load(KS.key, null); } catch { v = null; } return { on: v?.on ? 1 : 0, since: +v?.since || 0, rows: arr(v?.rows), al: v?.al && typeof v.al === 'object' ? v.al : {}, kv: +v?.kv || 0, kvs: +v?.kvs || 0 }; };
export const kvOn = cfg => ksOn(cfg) && cfg.ksVote !== 'off';
// 최근 것만 남김 · 새 규칙 비교에 쓰는 줄(k)은 더 오래
const trim = rows => { if (rows.length <= KS.keep) return rows; const cut = rows.length - KS.keep, k = rows.slice(0, cut).filter(r => r.k); return [...k.slice(-KS.keepK), ...rows.slice(cut)]; };
// 찬성 수: 합의실 표 (못 받은 회의면 점수판 직원 점수에서 바로 셈 → 표를 못 읽어 못 사는 일 막음)
export const ksBuy = row => (fin(row?.cnK) ? row.cnK : row?.parts ? votesOf(row).filter(v => v > 0).length : null);

// ── 2관문: 최근 성적 마이너스 직원 ─────
export function badStaff(rows, now = Date.now(), C = KS) {
  const R = arr(rows).filter(r => fin(r.y) && r.t >= now - C.badDays * 864e5), av = xs => xs.reduce((s, r) => s + r.y, 0) / xs.length;
  return CS_STAFF.filter((_, a) => { if (!a) return false; const p = R.filter(r => r.v[a] > 0), q = R.filter(r => !(r.v[a] > 0)); return p.length >= C.badMin && q.length >= C.badMin && av(p) < av(q); }); // 시완은 점수 칸이 아니라 뺌
}
export function badNow(now = Date.now()) { if (!BM || now - BM.at > KS.badMs || now < BM.at) { let s = []; try { s = badStaff(tnRows(load('preds', []), now - KS.badDays * 864e5), now); } catch { s = []; } BM = { at: now, s }; } return BM.s; }
export function adjScore(row, score, bad, wt = () => 1) {
  const v = row?.parts ? votesOf(row) : [], cut = arr(bad).reduce((s, k) => { const x = v[CS_STAFF.indexOf(k)]; return s + (x > 0 ? (1 - KS.badK) * x * (fin(wt(k)) ? wt(k) : 1) : 0); }, 0);
  return fin(score) ? r2(score - Math.max(0, cut - (1 - KS.badK) * (fin(row?.bc?.dup) ? row.bc.dup : 0))) : null; // 겹친 가점은 합계에서 이미 빠진 만큼 두 번 안 뺌
}
// 🗳 재윤·하준 둘 다 + → 둘의 평균만큼 점수에서 빼고 찬성 1명 덜 셈 (성적 나쁜 직원은 이미 줄인 점수로) | null
export function oneVote(row, bad, wt = () => 1) {
  const v = row?.parts ? votesOf(row) : null, f = k => { const x = v[CS_STAFF.indexOf(k)], w = wt(k); return x > 0 ? x * (arr(bad).includes(k) ? KS.badK : 1) * (fin(w) ? w : 1) : 0; }; if (!v) return null;
  const a = f('DIANA'), b = f('TAPE'); return a > 0 && b > 0 ? r2((a + b) / 2) : null;
}
// ── 3관문: 보유 코인과 겹침 ─────
const soon = (p, ms) => { let t; return Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => { t = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(t)); };
export async function sameHeld(m, { eng = ENG, barsOf = spBarsOf, now = Date.now() } = {}) {
  const P = arr(eng?.st?.positions).filter(p => !p.mode || p.mode === (eng.cfg?.mode || 'dry')), own = P.filter(p => p.market === m), held = [...new Set(P.map(p => p.market))].filter(k => k !== m);
  if (own.length && !(ftOn(eng?.cfg) && eng.lotCodeOnly?.(m))) { const ab = eng?.ab6?.(m); return { dup: true, n: 0, held: held.length + 1, names: [], ...(ab?.ok ? { add: 1 } : ab?.no ? { no: ab.no } : {}) }; } // ➕ v228.263 본전 근처·수익 중이면 6,000원 한 번 더
  const lot = own.length ? { lot: 1 } : {}; // 🤝 v228.261 유진·하준만 가진 코인은 회의 몫을 따로 6,000원 (주문 단계 lots.js 와 같은 규칙 · 합쳐 한 코인 한도 안)
  if (held.length < KS.same) return { dup: false, n: 0, held: held.length, names: [], ...lot };
  let left = KS.fetchMax; const ret = async k => { let x = null; try { x = hourRets(barsOf(k), now); } catch { x = null; } if (x?.size >= 8 || typeof eng?.api?.candles !== 'function' || left-- <= 0) return x; const raw = await soon((async () => eng.api.candles(k, 5, 30))(), KS.timeoutMs); return arr(raw).length ? hourRets(normCandles(raw).sort((a, b) => (a.t < b.t ? -1 : 1)), now) : x; };
  const [me, ...R] = await Promise.all([m, ...held].map(ret)), C = R.map((r, i) => [held[i], me && r ? corrOf(me, r) : null]), hit = C.filter(c => c[1] != null && c[1] >= KS.corr).sort((a, b) => b[1] - a[1]);
  return { ...lot, dup: false, n: hit.length, held: held.length, unk: C.filter(c => c[1] == null).length, names: hit.map(c => c[0].replace('KRW-', '')) };
}
// 🙋 v228.257 심사 전에 2관문을 지날 수 있는 후보인지 (지금 가진 숫자로만 · 순서에만 씀)
export function ksLike(row, { cfg, need, spread = null, wt, pick = null } = {}, bad = badNow()) {
  if (!row?.parts) return false; const tt = ttMeet(cfg); if (tt && pick && hotNow(pick, cfg)) return false; /* 🚦 소액 통과 후보는 뒤로 */ const v = votesOf(row), one = kvOn(cfg) ? oneVote(row, bad, wt) : null, a0 = adjScore(row, row.total, bad, wt), adj = one ? r2(a0 - one) : a0, b0 = ksBuy(row), buy = one ? b0 - 1 : b0, levi = v[CS_STAFF.indexOf('LEVI')];
  return fin(adj) && fin(need) && adj >= need && !(kvOn(cfg) && levi === 0) && (buy >= MEET_CONFIG.ace.cheer || (!tt && keOk({ adj, need, buy, one, levi, spread })));
}
export const ksFirst = cfg => ksOn(cfg) && keSet(cfg);
// ── 결재 한 번 → { a: 승우 답과 같은 모양, log: 기록 한 줄 } · hk: 리스크 위원회 결론 (회의 코드가 못 돌았으면 위원회 결론으로)
export async function ksSign({ cfg, hk, pick, row, score, need, J = null, conf, via = 'm', wt }, io = {}) {
  if (!ksOn(cfg) || !hk) return null;
  const V = (hk.verdict === 'reject' || hk.floor ? null : hk.mc) || { verdict: hk.verdict === 'reject' || hk.floor ? 'REJECT' : hk.size ? 'REDUCE' : 'PASS', k: hk.size || 1, why: [hk.floor || arr(hk.mc?.why)[0] || hk.why].filter(Boolean) }, R = mcCfg().risk;
  const sp = J?.F?.spread ?? pick?.book?.spreadPct, w = J?.bear?.wall, hot = hotNow(pick, cfg), tt = ttMeet(cfg), s1 = tt && hk.mc ? '' /* 🚦 v228.258 호가·매도벽은 서진만 봄 (서진 코드가 못 돌았을 때만 여기서) · 추격은 6,000원 */ : hot && !tt ? `추격 매수 (${hot})` : fin(sp) && sp > KS.spread ? `호가 차이 ${sp}%` : w && w.distPct <= R.wallNearPct && w.x >= R.wallX ? `+${w.distPct}%에 ${w.x}배 매도벽` : '';
  const bad = (io.bad || badNow)(), buy0 = ksBuy(row), adj0 = adjScore(row, score, bad, wt), low = bad.filter(k => row?.parts && votesOf(row)[CS_STAFF.indexOf(k)] > 0).map(k => KO[k] || k);
  const kv = kvOn(cfg), one = kv ? oneVote(row, bad, wt) : null, adj = one ? r2(adj0 - one) : adj0, buy = one ? buy0 - 1 : buy0, lv0 = kv && !!row?.parts && votesOf(row)[CS_STAFF.indexOf('LEVI')] === 0, t1 = one ? ' · 재윤·하준은 1표' : '';
  const s20 = V.verdict === 'REJECT' || !fin(adj0) || !fin(need) || adj0 < need || !(buy0 >= MEET_CONFIG.ace.cheer); // 예전 규칙으로도 거절인가
  const ft = tt && ftOn(cfg), lo = fin(score) && fin(need) && r2(score) < r2(need); // 🏎 v228.260 시완 신호를 지난 후보는 기준 아래여도 6,000원
  const sf = !tt || V.verdict === 'REJECT' || !fin(score) || !fin(need) || !fin(adj) || (lo && !(ft && pick?.sim?.pass)) ? null : [hot && 'hot', lv0 && 'levi', lo ? 'low' : adj < need && 'score', !(buy >= MEET_CONFIG.ace.cheer) && 'cheer', row?.shk && 'shake', row?.su4 && 'setup'].filter(Boolean); // 🚦 막지 않고 6,000원으로 통과시킬 이유 (null = 예전 규칙)
  const e2 = !tt && !s1 && V.verdict !== 'REJECT' && !!row?.parts && (io.ease || keOn)(cfg) && keOk({ adj, need, buy, one, levi: votesOf(row)[CS_STAFF.indexOf('LEVI')], spread: sp }); // 🙋 v228.257 찬성 1명만 모자람 → 6,000원
  const s2 = e2 || sf ? '' : V.verdict === 'REJECT' ? `리스크 기각${arr(V.why).length ? ` (${String(V.why[0]).slice(0, 50)})` : ''}` : !fin(adj) || !fin(need) ? '점수를 못 읽음' : lv0 && !s20 ? '헌재 0점 (선물 신호가 중립이거나 자료 없음)' : adj < need ? `점수 ${adj} < 기준 ${r2(need)}${t1}${adj0 < score - 0.005 && score >= need ? ` (${low.join('·')} 성적 나빠 ${r2(score)}에서 줄임)` : ''}` : !(buy >= MEET_CONFIG.ace.cheer) ? `찬성 ${buy ?? 0}명뿐${t1}` : lv0 ? '헌재 0점 (선물 신호가 중립이거나 자료 없음)' : '';
  let s3 = '', H = null; if (!s1 && (!s20 || e2 || sf)) { try { H = await (io.held || sameHeld)(pick.market); } catch { H = null; } s3 = (H?.dup && !(H.add && sf)) || (H?.lot && !sf) ? `이미 가진 코인${H.no ? ` (${H.no})` : ''}` : H?.n >= KS.same && !sf ? `보유 ${H.names.slice(0, 2).join('·')}와 1시간 흐름이 비슷함` : ''; }
  if (sf && H?.n >= KS.same) sf.push('same'); if (sf && H?.lot) sf.push('lot'); if (sf && H?.add) sf.push('add'); let soft = sf?.length && !s1 && !s3 ? sf.join(',') : ''; // 🚦
  if (!s1 && !s2 && !s3 && mnHold(hk.mh, V.minOnly || e2 || soft)) { s3 = `민호: 위험 1개라 6,000원 매수는 보류 (${MN_TAG.hold})`; hk.mh.t = MN_TAG.hold; reTag(pick?.market, { mh: MN_TAG.hold }); } // 🛡 v228.267
  const ob = J?.F?.ob, sum = xs => arr(xs).reduce((t, x) => t + x[1], 0), bx = ob && sum(ob.a) > 0 ? sum(ob.b) / sum(ob.a) : null, strong = !e2 && !soft && V.verdict === 'PASS' && adj >= need + KS.lead && J?.F?.buy1 >= KS.buy1 && bx >= KS.bidX;
  const k = kv && !s1 && !s20 && !s3 ? 1 : 0, ok = !s1 && !s2 && !s3, z = ok ? (V.verdict === 'REDUCE' ? V.k : e2 || soft ? KS.half : strong && !hk.mh ? KS.max : 1) : 0, g = [s1 ? 0 : 1, s2 ? 0 : 1, s1 || s2 ? null : s3 ? 0 : 1], mk = x => (x == null ? '–' : x ? '✅' : '❌');
  const why = ok ? `점수 ${adj}(기준 ${r2(need)}) · 찬성 ${buy ?? 0}명 · ${soft ? `${ttKo(soft)} → 막지 않고 6,000원` : e2 ? `1명 모자라지만 호가 차이 ${sp}% → 6,000원` : V.minOnly ? '리스크 경고라 6,000원' : V.verdict === 'REDUCE' ? `리스크 줄이기 ×${V.k}` : strong ? `강한 통과 ×${hk.mh ? (hk.mh.n ? 1 : 1.5) : KS.max}` : '기본 ×1'}` : s1 || s2 || s3, t = `[코드결재 ${ok ? '승인' : '거절'} | ${why} | 1안전 ${mk(g[0])} 2합의 ${mk(g[1])} 3분산 ${mk(g[2])}]`, px = +pick?.ticker?.price, p = +pick?.sim?.pUp60m;
  if (ok && strong && hk.mh && !hk.mh.n && !hk.mh.x) { hk.mh.u = 1; hk.mh.t = MN_TAG.up; reTag(pick?.market, { mh: MN_TAG.up }); } // 🛡 강한 신호도 ×1.5
  return { ...(ok && e2 ? { e2: 1 } : {}), ...(ok && soft ? { tt: soft } : {}), tf: ok ? tfRow(J, hk.mc) : null, a: { decision: ok ? 'BUY' : 'HOLD', verdict: ok ? 'approve' : 'reject', confidence: ok ? conf : Math.min(conf, 50), size_multiplier: ok ? z : 0.25, premortem: '', risk_codes: [], risk_evidence: '', summary: t, code: true, ks: 1, ksW: why, noCal: true },
    log: { m: pick?.market, ok: ok ? 1 : 0, g: g.map(x => (x == null ? '-' : x)).join(''), w: why.slice(0, 90), s: fin(score) ? r2(score) : null, a: adj, n: fin(need) ? r2(need) : null, b: buy, ...(k ? { k } : {}), ...(e2 ? { e: 1 } : {}), ...(ok && soft ? { tt: soft } : {}), ...(hk.mh ? { mh: hk.mh.t } : {}), z: r2(z), v: via, ...(px > 0 ? { px } : {}), ...(p > 0 && p <= 100 ? { p: r2(p / 100) } : {}), ...(H?.unk ? { u: H.unk } : {}) } };
}
// over: 코드 결재 뒤 다른 안전 규칙(큰 악재 등)이 막은 이유
export function ksNote(K, over = '', now = Date.now()) {
  if (roWatch() || !K?.log) return ''; const b = ksBook(), x = over ? { ...K.log, k: 0, ok: 0, z: 0, w: String(over).slice(0, 90) } : K.log;
  save(KS.key, { ...b, rows: trim([...b.rows, { t: now, ...x }]) }); if (x.ok && K.tf) tfAdd(K.tf, now); return over ? `[코드결재 거절 | ${x.w} | 1안전 ❌]` : K.a.summary;
}
// 1시간 뒤 결과 (승인·거절 모두 · 비용 뺀 %) · 값을 못 보면 x 표시만
export function ksGrade(rows, eng, now = Date.now()) {
  const q = arr(eng?.polls).at(-1), live = q && now - q.at <= 90e3, cost = 2 * ((+eng?.cfg?.feePct || 0) + (+eng?.cfg?.slippagePct || 0)); let ch = false;
  const out = rows.map(r => { if (r.y !== undefined || r.x || !(r.px > 0) || now < r.t + KS.gradeMin * 60e3) return r; const p = live ? +q.px?.[r.m] : 0; if (p > 0 && now <= r.t + KS.dropMin * 60e3) { ch = true; return { ...r, y: r2((p / r.px - 1) * 100 - cost) }; } if (now > r.t + KS.dropMin * 60e3) { ch = true; return { ...r, x: 1 }; } return r; });
  return ch ? out : rows;
}
// ── 실전 성적 (일지 → 코드가 결재한 진짜 거래만) ─────
export function ksSum(trades, b = ksBook()) {
  const at = t => Date.parse(t.at) || 0, T = arr(trades).filter(t => t?.ai?.ks && !t.ai.ks2 && !t.ai.tt /* 🙋🚦 따로 셈 */ && t.mode === 'live' && !t.gone && t.pct != null && fin(+t.pct) && at(t) >= b.since).sort((x, y) => at(x) - at(y));
  let run = 0; for (const t of [...T].reverse()) { if (+t.pct < 0) run++; else break; }
  const n = T.length, per = n ? r2(T.reduce((s, t) => s + +t.pct, 0) / n * 100) : null; return { n, win: n ? T.filter(t => +t.pct > 0).length / n : 0, per, run, half: run >= KS.run, review: n >= KS.n && per < KS.base };
}
// 알릴 것 (한 번 알린 단계는 다시 안 알림 · 20건 뒤엔 10건마다 다시 봄)
export function ksAlerts(x, al = {}) {
  const out = [], step = x.n >= KS.n ? Math.floor((x.n - KS.n) / KS.again) + 1 : 0, rs = x.run >= KS.run ? Math.floor((x.run - KS.run) / KS.runStep) + 1 : 0, nx = { ...al }, back = '되돌리려면 ⚙ 설정 → 👔 승우 최종 결재 → Haiku';
  if (step > (+al.step || 0)) { nx.step = step; if (x.per < KS.base) out.push(`👔 코드 결재 되돌리기 검토: 실전 ${x.n}건 1만원당 ${sg(x.per)}원 (${x.per < 0 ? '손해' : '이익이지만'} · Haiku 기준 +${KS.base}원보다 낮음). ${back}`); }
  if (rs > (+al.run || 0)) out.push(`👔 코드 결재 ${x.run}연패: 다음에 이길 때까지 회의 매수 금액을 절반으로 줄여요 (실전 ${x.n}건 · 1만원당 ${sg(x.per)}원). ${back}`);
  nx.run = rs; return { out, al: nx };
}
// 🗳 새 규칙 점검 (순수): 예전 규칙이면 샀을 것 전체 vs 새 규칙으로 산 것 · 1시간 뒤 1만원당
export function kvSum(b) {
  const R = arr(b?.rows).filter(r => r.k && fin(r.y) && r.t >= (b.kv || Infinity)), m = X => (X.length ? r2(X.reduce((s, r) => s + r.y, 0) / X.length * 100) : null), N = R.filter(r => r.ok && !r.tt), C = R.filter(r => !r.ok || r.tt); // 🚦 소액 통과는 '새로 막은 것' 쪽으로 비교
  return { n: N.length, per: m(N), old: m(R), cut: C.length, cper: m(C), review: N.length >= KS.vn && !!C.length && m(N) < m(R) };
}
export function ksTick(eng, now = Date.now(), { tg = tgRisk } = {}) {
  if (roWatch() || eng?.roOn) return null; const on = ksOn(eng?.cfg); let b = ksBook();
  const rows = ksGrade(b.rows, eng, now); if (rows !== b.rows) { b = { ...b, rows }; save(KS.key, b); }
  if (!on) { if (b.on) save(KS.key, { ...b, on: 0 }); return null; }
  if (!b.on) { save(KS.key, { ...b, on: 1, since: now, al: {} }); return null; } // 켠 때부터 새로 셈
  const V = kvOn(eng.cfg); if (V !== !!b.kv) { b = { ...b, kv: V ? now : 0, kvs: 0 }; save(KS.key, b); }
  if (V) { const s = kvSum(b), st = s.n >= KS.vn ? Math.floor((s.n - KS.vn) / KS.again) + 1 : 0; if (st > b.kvs) { b = { ...b, kvs: st }; save(KS.key, b); if (s.review) { const t = `🗳 찬성 새 규칙 되돌리기 검토: 산 것 ${s.n}건이 1만원당 ${sg(s.per)}원, 예전 규칙이면 ${sg(s.old)}원 (1시간 뒤 기준). 되돌리려면 ⚙ 설정 → 🗳 찬성 새 규칙 → 끔`; try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `ksvote|${b.kv}|${st}`, eng.cfg); } catch { /* 알림만 */ } } } }
  let T; try { T = load('journal', []); } catch { return null; }
  const x = ksSum(T, b), r = ksAlerts(x, b.al);
  if (JSON.stringify(r.al) !== JSON.stringify(b.al)) save(KS.key, { ...b, al: r.al });
  for (const t of r.out) { try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `acesign|${b.since}|${x.n}|${x.run}`, eng.cfg); } catch { /* 알림만 */ } }
  return x;
}
// 5연패: 주문 직전 금액 절반 (최소 6,000원 · 나눠 사기 계획은 합쳐서 한 번 · 손절선 그대로)
export function ksHalf(pd, x) {
  if (!pd?.ai?.ks || pd.ai.ks2 || pd.ai.tt || !x?.half || !(+pd.krw > 0)) return false; const tot = +pd.krw + (+pd.split?.rest || 0), to = Math.max(KS.minKRW, Math.floor(tot * KS.half)); if (to >= tot) return false;
  const k = to / +pd.krw; delete pd.split; delete pd.dca; pd.krw = to; if (fin(pd.maxLossKRW)) pd.maxLossKRW = Math.round(pd.maxLossKRW * k); pd.ai = { ...pd.ai, ksh: 1 }; return true;
}
export function ksInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__ksIn) return; P.__ksIn = 1; let at = 0;
  const wrap = (k, f) => { const o = P[k]; if (typeof o === 'function') P[k] = Object.assign(function (...a) { return f.call(this, o, a); }, o); };
  wrap('tick', function (o, a) { ENG = this; try { const n = Date.now(); if (n - at >= KS.everyMs) { at = n; ksTick(this, n); keTick(this, n); ttTick(this, n); } } catch { /* 기록만 */ } return o.apply(this, a); });
  wrap('cycle', function (o, a) { ENG = this; return o.apply(this, a); });
  wrap('scalpGo', function (o, a) { ENG = this; try { if (a[1]) { const w = a[0], k = w?.approved && w?.ks; a[1].ksg = k ? 1 : 0; a[1].ks2 = k && w.ks2 ? 1 : 0; a[1].tt = k && w.tt ? w.tt : ''; if (k && w.m6) a[1].nc6 = 2; } } catch { /* 꼬리표만 */ } return o.apply(this, a); });
  wrap('propose', function (o, a) {
    const r = a[0];
    try { if ((r?.ace?.ks && r.ace.decision === 'BUY') || (/^w(ait|break)$/.test(r?.via || '') && r.pick?.ksg)) { r.ai = { ...(r.ai || {}), ks: 1, ...(/^w/.test(r.via || '') && r.pick?.ks2 ? { ks2: 1 } : {}), ...(/^w/.test(r.via || '') && r.pick?.tt ? { tt: r.pick.tt } : {}) }; if (r.guard?.size_multiplier > 1 && r.plan) r.plan = { ...r.plan, up15: 1 }; } } catch { /* 꼬리표만 */ } // up15: 키우기는 다른 줄이기를 채우는 데까지만 · 1회 주문 한도 위로 안 감
    return o.apply(this, a);
  });
  wrap('closeAsk', function (o, a) { try { const pd = this.st?.pending; if (pd?.ai?.ks && a[0] && a[0] !== '반려' && ksHalf(pd, ksSum(load('journal', [])))) this.ui?.say?.('GUARD', `👔 ${pd.name}: 코드 결재 연패 중이라 절반(${pd.krw.toLocaleString('ko-KR')}원)만 삽니다`); } catch { /* 주문 그대로 */ } return o.apply(this, a); });
}
const kvHtml = b => { if (!b.kv) return ''; const s = kvSum(b); return `${s.review ? '<p class="note zmsg">⚠ 찬성 새 규칙 되돌리기 검토: 예전 규칙보다 나빠요.</p>' : ''}<p class="note">🗳 찬성 새 규칙 (헌재 0점 차단 · 재윤·하준 1표): 산 것 ${s.n}/${KS.vn}건${s.per == null ? '' : ` 1만원당 ${sg(s.per)}원`}${s.old == null ? '' : ` · 예전 규칙이면 ${sg(s.old)}원`} · 새로 막은 것 ${s.cut}건${s.cper == null ? '' : ` ${sg(s.cper)}원`}. 1시간 뒤 기준이에요.</p>`; };
// 실험실 카드
export function ksHtml(x, b, { on, art = '', ease = '', pct = v => `${Math.round(v * 100)}%`, cmp = '', esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`) } = {}) {
  const day = b.rows.filter(r => r.t >= Date.now() - 864e5), ok = day.filter(r => r.ok).length, kst = (t, a, z) => new Date(t + 9 * 3600e3).toISOString().slice(a, z).replace('T', ' ');
  const L = b.rows.slice(-8).reverse().map(r => `<li><b>${kst(r.t, 11, 16)} ${esc(String(r.m || '').replace('KRW-', ''))} ${r.ok ? '승인' : '거절'}</b> ${esc(r.w)} <small>관문 ${esc([...String(r.g)].map(c => (c === '1' ? '✅' : c === '0' ? '❌' : '–')).join(''))}${r.y !== undefined ? ` · 1시간 뒤 ${sg(r.y)}%` : ''}</small></li>`).join('');
  return `<div class="zc"><div class="zh">${art}<h3>👔 승우 최종 결재</h3><i class="zb${on ? ' zb-l' : ''}">${on ? '● 코드 (실전)' : '◆ Haiku'}</i></div>${on ? `${x.review ? '<p class="note zmsg">⚠ 되돌리기 검토: 20건 성적이 기준보다 낮아요.</p>' : ''}${x.half ? `<p class="note zmsg">⚠ ${x.run}연패 중: 이길 때까지 절반만 사요.</p>` : ''}${x.n ? `<table class="zt"><tr><th>전환 뒤 실전</th><th>승률</th><th>1만원당</th><th>연패</th></tr><tr><td>${x.n}건</td><td>${pct(x.win)}</td><td class="${x.per > 0 ? 'zup' : x.per < 0 ? 'zdn' : ''}">${sg(x.per)}원</td><td>${x.run}번</td></tr></table>` : '<p class="empty">코드가 결재한 실전 거래가 끝나면 쌓여요.</p>'}${kvHtml(b)}${ease}${L ? `<details data-k="ks"><summary>최근 결재 이유 (하루 ${day.length}번 중 승인 ${ok}번)</summary><ul>${L}</ul></details>` : ''}<p class="note">${b.since ? `${kst(b.since, 5, 16)}부터 · ` : ''}첫 점검까지 ${Math.min(x.n, KS.n)}/${KS.n}건. ${KS.n}건부터 1만원당 +${KS.base}원보다 낮으면 텔레그램으로 알려요. ${KS.run}연패면 절반만 사요. 되돌리기: ⚙ 설정 → 👔 승우 최종 결재.</p>` : ''}${cmp}</div>`;
}
