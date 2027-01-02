// 📏 v228.275 회의 매수 일직선 4단계 (대표님 확정 · 코드 · AI 추가 0원) ⚙ meetLine 'on'(기본) | 'off' 예전 회의 규칙
//  ① 절대 차단 4개: 큰 악재 · 호가 차이 0.25%↑ · 매수 잔량 모자람 · 가까운 매도벽 (서진이 한 번만) + 급락(5분 −3%) · 이미 가진 코인
//  ② 단일 관문: 차트 방향 2↑ · 흔들림 35% 아래 · 매도 쏠림 아님(−0.3 초과) · 팀 점수 합계 ≥ 기준 (한 줄)
//  ③ 금액 15,000원 고정 (v228.293) (늘리기·줄이기 없음)  ④ 주문 + 한 줄 기록
//  직원별 점수·찬성 수·확신도·민호 위험 개수는 판단에 안 쓰고 meetLineLog 에만 남김
//  그대로: 비상 정지·하루 손실 한도·보유 수·코인별 한도·손절 뒤 쉼·유의 종목 (engine blockOrd) · 손절 상한 1.2% · 시완 상위 20% 검문
//  증액(big_meeting)은 잠금: mlGate 를 넘어도 스스로 안 늘림 (표시만)
import { load, save, roWatch } from './store.js';
import { roundTripPct } from './risk.js';
import { isScalp } from './sim.js';
import { mcJudge, decide_risk_verdict, mcSave, bullSay, bearSay, riskSay, MEET_CONFIG } from './meetcode.js';
import { ksOn, sameHeld, ksBuy } from './acesign.js';
import { order_feasibility_guard } from './meetskills.js';
import { mnExtreme, mnJudge } from './minho.js';
import { csScore } from './confscore.js';
import { votesOf } from './consensus.js';
import { shakeOf } from './simup.js';
import { riskTeamCode } from './codecrew.js';
import { isMeetVia } from './meetfloor.js';
import { lvNote } from './levlab.js';
import { bcAdd } from './blockcount.js';
import { swBook } from './swing.js';
import * as J from './journal.js';

export const ML = Object.freeze({ key: 'meetLineLog', krw: 15000 /* 💰 v228.293 대표님 결정 (예전 6,000원) */, sw: Object.freeze({ sp: 1.2, tp: 100, min: 72 * 60 }) /* 🌊 v228.288 스윙 실전은 C안만 (swlive.js): 손절 1.2% · 고정 목표 없음(100% 는 숫자 칸) · 72시간 */, mtf: 2, pn: 35, imb: -0.3, stopMin: 0.5, stopMax: MEET_CONFIG.plan.maxStopPct, keepOk: 600, keepNo: 300, sameMs: 30 * 60e3, gradeMs: 60 * 60e3, dropMs: 90 * 60e3, everyMs: 30e3, bnMs: 6 * 3600e3 });
export const ML_GATE = Object.freeze({ n: 100, days: 14, topPct: 2, sw: 30 });
const uid = () => Math.random().toString(36).slice(2, 10), fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, won = n => Math.round(+n || 0).toLocaleString('ko-KR'), nn = v => (fin(v) ? v : null);
const nm = m => String(m).replace(/^KRW-/, '').replace(/[^A-Za-z0-9]/g, '');
export const mlOn = cfg => !!cfg && cfg.meetLine !== 'off' && cfg.mode !== 'hand' && isScalp(cfg) && ksOn(cfg);
// 🪑 v228.277 통일된 회의 (meetone.js) · MLH.pre: 주문 바로 앞 검사 (meetone 이 설치)
export const moOn = cfg => mlOn(cfg) && cfg.meetOne !== 'off';
export const MLH = { pre: null, no: null }; // no: 주문 길에서 막힌 까닭을 회의 기록에 알림
// 새 회의 금액: ⚙ meetKrw 원 | 'risk' 비중 (한 번 손실 한도 ÷ 손절 폭 · 한 코인 한도) → 계좌 한도·하루 남은 손실·현금 안으로만 줄임
export function moSize(cfg, { equity = 0, cash = Infinity, sp = ML.stopMax, room = Infinity, lossLeft = Infinity } = {}) {
  const loss = (sp + roundTripPct(cfg)) / 100, cap = equity * (+cfg.maxPositionPct || 0) / 100, risk = Math.min(equity * (+cfg.riskPerTradePct || 0) / 100, lossLeft) / loss, want = cfg.meetKrw === 'risk' ? Infinity : +cfg.meetKrw >= 5000 ? +cfg.meetKrw : ML.krw;
  const k = Math.floor(Math.min(want, cap, risk, room, cash / 1.01)); return fin(k) && k > 0 ? k : 0;
}
// 🔒 v228.281 증액 잠금: 새 4인 규칙(o: 2)으로 통과한 기록이 관문(100건·14일·앞뒤 절반·상위 2% 빼도 플러스)을 다 넘기 전엔 ⚙ 값과 상관없이 15,000원까지만
export const moGate = (b = mlBook()) => mlProof(b.rows.filter(r => r.o === 2));
export const moMin = (krw, sp) => order_feasibility_guard({ side: 'B', krw, stopPct: sp }).ok; // 빗썸 최소 주문 5,000원 + 여유 = 6,000원↑ (5,100원 아래로 내려가면 못 팔기 전에 정리하는 장치가 있어 딱 5,000원은 사자마자 팔림)

// ── ② 단일 관문 (순수) → '' 통과 | 이유 ── 차트 방향을 모르면 안 삼 · 흔들림·쏠림을 모르면 그 줄만 안 봄
export function mlGate({ mtf = null, pn = null, imb = null, total = null, need = null } = {}) {
  if (!fin(mtf)) return '차트 방향을 못 읽음';
  if (mtf < ML.mtf) return `차트 방향 ${mtf} (${ML.mtf} 이상이어야 함)`;
  if (fin(pn) && pn >= ML.pn) return `흔들림 손절 확률 ${Math.round(pn)}% (${ML.pn}% 아래여야 함)`;
  if (fin(imb) && imb <= ML.imb) return `매도 쏠림 ${r2(imb)}`;
  if (!fin(total) || !fin(need) || total < need) return `팀 점수 ${fin(total) ? total : '–'}점 (기준 ${need}점)`;
  return '';
}
// 점수판 줄 + 후보 → 관문·기록에 쓰는 숫자
export const mlIn = (b, pick, need) => ({ mtf: nn(b?.mtf ?? pick?.cf?.mtf), pn: nn(shakeOf(pick?.sim)), imb: nn(pick?.book?.imbalance), sp: nn(pick?.book?.spreadPct), total: nn(b?.total), need: nn(need) });

// ── 기록 ── 줄: { t 시각, m 코인, ok 1 통과|0, w 이유, mtf 차트 방향, pn 흔들림 %, imb 쏠림, sp 호가 차이 %, s 팀 점수, n 기준, v 직원별 점수[7], c 확신도, b 찬성 수, mh 민호 위험 수, bn 바이낸스 1|0|null, px 값, y 1시간 뒤 비용 뺀 % | x 1 못 잼 }
let ENG = null; export const mlEng = e => { ENG = e; };
export const mlBook = () => { let v; try { v = load(ML.key, null); } catch { v = null; } return { since: +v?.since || 0, rows: arr(v?.rows), bn: arr(v?.bn), bnAt: +v?.bnAt || 0 }; };
const trim = R => { const no = R.filter(r => !r.ok).slice(-ML.keepNo), ok = R.filter(r => r.ok).slice(-ML.keepOk); return [...no, ...ok].sort((a, b) => a.t - b.t); };
const put = (b, now = Date.now()) => save(ML.key, { since: b.since || now, rows: trim(b.rows), bn: b.bn, bnAt: b.bnAt });
export const bnTag = (m, list) => { const L = list || mlBook().bn; return L.length ? (L.includes(nm(m)) ? 1 : 0) : null; };
export function mlAdd(rows, now = Date.now()) {
  if (roWatch()) return 0; const b = mlBook(); let n = 0;
  for (const r of rows) { const d = b.rows.findLast(x => x.m === r.m); if (d && now - d.t < ML.sameMs && (d.ok || !r.ok) && d.ok === r.ok) continue; b.rows.push({ t: now, ...r, bn: bnTag(r.m, b.bn) }); n++; }
  if (n) put(b, now); return n;
}
const rowOf = (b, pick, x, ok, w, mh = null) => ({ m: b.market, ok: ok ? 1 : 0, w, mtf: x.mtf, pn: x.pn, imb: x.imb, sp: x.sp, s: x.total, n: x.need, v: (() => { try { return b.parts ? arr(votesOf(b)).map(r2) : []; } catch { return []; } })(), c: csScore({ mtf: x.mtf, total: x.total, pn: x.pn, spr: x.sp }), b: nn(ksBuy(b)), mh, px: +pick?.ticker?.price || 0 });
export function mlGrade(rows, eng, now = Date.now()) {
  const q = arr(eng?.polls).at(-1), live = q && now - q.at <= 90e3, cost = roundTripPct(eng?.cfg || {}); let ch = false;
  const out = rows.map(r => {
    if (r.y !== undefined || r.x || !(r.px > 0) || now < r.t + ML.gradeMs) return r;
    const p = live && now <= r.t + ML.dropMs ? +q.px?.[r.m] : 0;
    if (p > 0) { ch = true; return { ...r, y: r2((p / r.px - 1) * 100 - cost) }; }
    if (now > r.t + ML.dropMs) { ch = true; return { ...r, x: 1 }; } return r;
  });
  return ch ? out : rows;
}

// ── 회의 (agents.js 가 점수판까지 만든 뒤 부름) ──
//  d: { board, need, base, regime, max 심사 수, mx 살 수 있는 수, newsOf, news(pick), stop(i, ms), more(ms, 산 것), costOf, norm, blitz, hold(row) 안 본 이유, card(results, notes, main), ko }
export async function mlMeet(ctx, io, d) {
  const t0 = Date.now(), { board, need, base } = d, notes = {}, log = [], pskip = [], results = [], wins = [], go = [];
  const say = (w, t) => { try { io.say(w, t); } catch { /* 말만 */ } }, pickOf = m => ctx.snap.picks.find(p => p.market === m);
  for (const b of [...board].sort((x, y) => y.total - x.total)) {
    const pick = pickOf(b.market); if (!pick) continue;
    if (b.ai0) { notes[b.market] = d.hold?.(b) || '심사 안 함'; continue; }
    const x = mlIn(b, pick, need), g = mlGate(x);
    if (b.hv || g) { const w = b.hv ? `큰 악재 (${String(b.hv).slice(0, 40)})` : g; notes[b.market] = `📏 안 삼: ${w}`; if (b.total >= need || !mlGate({ ...x, total: 1, need: 0 })) log.push(rowOf(b, pick, x, 0, w)); continue; }
    go.push({ b, pick, x });
  }
  say('ZEN', go.length ? `📏 관문 통과 ${go.length}개: ${go.slice(0, 5).map(c => `${c.b.name} ${c.b.total}점`).join(', ')}` : `📏 관문을 통과한 후보가 없어요 (기준 ${need}점 · 차트 방향 ${ML.mtf}↑ · 흔들림 ${ML.pn}% 아래).`);
  let n = 0;
  for (const [i, c] of go.entries()) {
    const { b, pick, x } = c, left = w => go.slice(i).forEach(y => { notes[y.b.market] = `심사 안 함: ${w}`; });
    if (wins.length >= d.mx) { left('앞 순위를 삼'); break; }
    if (n >= d.max) { left(`한 회의에 최대 ${d.max}개까지`); break; }
    const st = (n && d.stop?.(n, Date.now() - t0)) || (wins.length && d.more?.(Date.now() - t0, wins.map(r => r.market))) || ''; if (st) { left(st); break; }
    let nb = null; try { nb = ctx.canBuy?.(pick, { top: i === 0 }); } catch { nb = null; }
    if (nb?.why) { notes[b.market] = `🚦 심사 안 함: 어차피 못 사요 (${nb.why})`; pskip.push({ market: b.market, why: nb.why }); say('ZEN', `🚦 ${b.name}: 어차피 못 사요 (${nb.why})`); continue; }
    n++; const r = await judge(ctx, io, d, c, say); results.push(r); notes[b.market] = r.line; if (r.decision === 'BUY') wins.push(r);
    log.push(rowOf(b, pick, x, r.decision === 'BUY', r.why, r.mhN)); delete r.mhN;
  }
  try { mlAdd(log); } catch { /* 기록만 */ }
  const main = wins[0] || results[0] || null; try { d.card?.(results, notes, main?.market || null); } catch { /* 그림만 */ }
  const ps = pskip.length ? { pskip } : {};
  if (!main) return { ...base, decision: 'HOLD', reason: pskip.length ? 'pskip' : 'line', ml: 1, notes, ...ps };
  const extras = wins.slice(1).map(r => ({ ...r, extra: true, mj: 1 }));
  return { ...main, others: results.filter(r => r !== main && !wins.includes(r)), extras, waits: [], notes, ...ps };
}
// 후보 하나: 절대 차단 (호가는 지금 것을 한 번만) → 뉴스 → 결재
async function judge(ctx, io, d, { b, pick, x }, say) {
  const out = { ...d.base, market: b.market, name: b.name || pick.name, pick, debate: [], ml: 1, wait: null }, no = (w, team = {}) => { const line = `📏 안 삼: ${w}`; say('NEUT', `${out.name}: ${w} → 안 사요`); return { ...out, decision: 'HOLD', reason: 'line', why: w, line, mhN: team.n ?? null }; };
  const H = await Promise.resolve(sameHeld(b.market)).catch(() => null); if (H?.dup) return no('이미 가진 코인');
  const mc = await mcJudge({ ctx, pick, base: d.blitz(pick), top: { ...b, need: d.need }, news: d.newsOf(b.market), norm: d.norm, costOf: d.costOf(pick) }).catch(() => null);
  if (!mc?.F?.ob || !(mc.plan?.sp > 0) || !(mc.plan?.tp > 0)) return no('지금 호가를 못 읽음');
  const V = decide_risk_verdict(mc.R0), fast = mnExtreme({ r5: pick.sf?.ret5m, btc15: ctx.btc15 });
  let mh = null; try { mh = mnJudge({ pick, codes: riskTeamCode(pick, true, false, { plan: mc.plan }).CONS.onCodes, spread: mc.F.spread, btc15: ctx.btc15 ?? null }); } catch { mh = null; }
  const team = { n: nn(mh?.n) };
  say('BULL', bullSay(mc)); say('BEAR', bearSay(mc)); try { mcSave(mc, V, null); } catch { /* 기록만 */ }
  if (V.verdict === 'REJECT') return no(V.why.join(' · '), team);
  if (fast) return no(fast, team);
  say('NEUT', riskSay({ verdict: 'PASS' }, out.name).replace('평소 크기로 통과', '절대 차단 4개 모두 통과'));
  const g = await d.news(pick); if (g?.stop) return no(`큰 악재 (뉴스 ${g.score}점 · ${g.view})`, team);
  const P = mc.plan, why = `차트 방향 ${x.mtf} · 흔들림 ${x.pn == null ? '–' : `${Math.round(x.pn)}%`} · 팀 점수 ${x.total}점 (기준 ${x.need}점)`, c = csScore({ mtf: x.mtf, total: x.total, pn: x.pn, spr: x.sp }) ?? 0;
  say('ACE', `✅ ${out.name} 매수 결재. ${why} → ${won(ML.krw)}원 (손절 −${r2(P.sp)}% · 목표 +${r2(P.tp)}%)`);
  return { ...out, decision: 'BUY', reason: 'line', why, line: `📏 매수: ${why}`, mhN: team.n, plan: { stop_price: P.stop, target_price: P.target, sp: P.sp, tp: P.tp, size_pct: 100, entry_style: 'market' },
    zen: { verdict: 'BUY', zo: 1, dain: 1, thesis: why, invalidation: `손절 −${r2(P.sp)}%`, key_evidence: [], risk_codes: [] }, guard: { approve: true, size_multiplier: 1, premortem: '', summary: why, team: {} }, ace: { decision: 'BUY', confidence: c, noCal: true, code: true, summary: why, risk_codes: [] } };
}

// 🪙 v228.287 회의 매수는 비트코인을 안 봄: 공통 관문(engine.block)의 'BTC 15분 급락'만 이 동기 호출 동안 모름으로 둠 (다른 관문·유진·코드 매수는 그대로)
export function noBtc(eng, f) { const own = Object.prototype.hasOwnProperty.call(eng, 'btc15'), o = eng.btc15; eng.btc15 = () => null; try { return f(); } finally { if (own) eng.btc15 = o; else delete eng.btc15; } }
// ── ③④ 주문 ── 회의 결재(ml)만 여기로 · 금액은 늘 15,000원
export async function mlGo(eng, res) {
  const no = w => { if (res.mo) try { MLH.no?.(res, w); } catch { /* 셈만 */ } eng.ui?.say?.('GUARD', `${res.name}: ${w} → 안 사요`); try { if (eng.wnCap?.ko) eng.wnCap.ko[res.market] = w; bcAdd('m', res.market, w); } catch { /* 셈만 */ } return 'block'; };
  if (res.extra && eng.extraBusy(res)) { if (res.mo) try { MLH.no?.(res, '다른 주문 중'); } catch { /* 셈만 */ } return 'busy'; }
  if (roWatch() || eng.roOn) return 'block';
  const ph = eng.ph(), m = res.market, price = +res.pick?.ticker?.price, sp = +res.plan?.sp, tp = +res.plan?.tp;
  if (!(price > 0) || !(sp > 0) || !(tp > 0)) return no('계획을 못 읽음');
  if (eng.heldOf(m)) return no('이미 가진 코인');
  const lot = eng.codeLotOf?.(m) || null, blk = (res.mo ? noBtc(eng, () => eng.blockOrd(ph, m, lot, false)) : eng.blockOrd(ph, m, lot, false)) || eng.autoWhy(0, m); if (blk) return no(blk);
  const mo = !!res.mo, sw = mo && res.style === 'SWING', top = sw ? ML.sw.sp : ML.stopMax, eq0 = Math.min(+eng.equity() || 0, (+eng.cfg.capitalKRW || 0) * 2), sp1 = Math.max(ML.stopMin, Math.min(top, sp)); let K = ML.krw;
  if (mo) { const dy = eng.st.day || {}, left = (+dy.startEquity || eq0) * (+eng.cfg.dailyLossPct || 0) / 100 + Math.min(0, +dy.realized || 0) + Math.min(0, +eng.dayUnreal?.() || 0); K = moSize(eng.cfg, { equity: eq0, cash: +await eng.broker.cashKRW(eng.st), sp: sp1, room: lot ? eng.lotRoom(lot) : Infinity, lossLeft: Math.max(0, left) }); if (K > ML.krw && (sw || !moGate().ok)) K = ML.krw; if (!moMin(K, sp1)) return no(`주문 금액 ${won(K)}원은 너무 작아 나중에 못 팔 수 있음`); }
  if (lot && eng.lotRoom(lot) < K) return no('한 코인 한도');
  const cap = Math.min(+eng.equity() || 0, (+eng.cfg.capitalKRW || 0) * 2) * (+eng.cfg.maxPositionPct || 0) / 100; if (cap < K) return no(`한 코인 한도 ${won(cap)}원`);
  const cash = +await eng.broker.cashKRW(eng.st); if (!(cash >= K * 1.01 - 2)) { no(`현금 ${won(cash)}원`); return 'cash'; } // 모자라면 작게 사지 않고 안 삼 (5,000원 아래로 떨어져 못 파는 일 방지)
  if (mo) { const g = MLH.pre ? await MLH.pre(eng, res) : { why: '회의 준비 중' }; if (g) return no(g.code ? `${g.why} [${g.code}]` : g.why); if (eng.st.pending || eng.heldOf(m)) return no('이미 가진 코인'); }
  const stopPct = r2(sp1), targetPct = r2(tp), id = uid(), via = res.via || eng.viaFor(m);
  const A = res.analysts || {}, say1 = (r, k = '') => { const it = arr(r?.items).find(i => i.market === m); return it ? `${it.score}점 ${it.view}` : k; };
  let style = null; try { style = sw ? null : eng.exitPickFor?.(res, null) || null; } catch { style = null; }
  eng.st.pending = {
    id, ...(Number.isInteger(res.mno) && res.mno > 0 ? { mno: res.mno } : {}), market: m, name: res.name, price, planPx: price, ...(fin(res.pick.book?.spreadPct) ? { spM: res.pick.book.spreadPct } : {}),
    krw: K, stopPct, targetPct, sizeK: 1, maxLossKRW: Math.round(K * (stopPct + roundTripPct(eng.cfg)) / 100), conf: res.ace.confidence, noCal: true, probe: false, ...(style ? { exitStyle: style, xp: 1 } : {}),
    thesis: res.zen.thesis, invalidation: res.zen.invalidation, premortem: '', reasons: {}, evidence: [], plan: res.plan, regime: res.regime,
    views: { TARO: say1(A.t), DIANA: say1(A.d), NOVA: say1(A.n), LEVI: say1(A.l), VIBE: say1(A.v, String(res.regime || '')), TAPE: say1(A.k) },
    sit: J.sitTags(res.pick), lessonIds: [], createdAt: Date.now(), expiresAt: Date.now() + eng.cfg.approvalTimeoutMin * 60e3, scalp: true, via, ...(res.pick.seenAt > 0 ? { seenAt: res.pick.seenAt } : {}), ai: { ml: 1, bn: bnTag(m), ...(mo ? { mo: 1, sg: res.sg, ...(res.tag ? { tag: res.tag } : {}), ...(res.b50 == null ? {} : { b50: res.b50 }), px: price, k: K, ...(sw ? { sw: 1 } : {}) } : {}) }, ...(sw ? { big4: { sw: 1, sl: stopPct, tp: targetPct, be: 999, maxMin: ML.sw.min, ...(res.c24 ? { c24: 1 } : {}) } } : {}) /* 🌊 20분 점검·약한 신호 매도 없이 손절·24시간 점검·72시간만 */, ...(lot ? { lot: lot.id } : {}),
    status: 'blocked', humanQA: [{ q: `${res.name} ${won(K)}원 매수 (손절 -${stopPct}%, 목표 +${targetPct}%)`, askedAt: new Date().toISOString() }],
  };
  eng.save();
  if (eng.autoOn || eng.scalpAuto) { eng.ui?.say?.('ACE', `⚡ ${res.name} ${won(K)}원 바로 삽니다. 손절 -${stopPct}%, ${res.c24 ? '최대 72시간' : `목표 +${targetPct}%`}.`); await eng.approve(eng.autoOn ? '자동 승인 (오토 모드)' : '자동 승인 (스캘핑)'); return 'buy'; }
  eng.ui?.say?.('ACE', `대표님, ${res.name} 매수 결재 부탁드립니다. ${won(K)}원, 손절 -${stopPct}%, 목표 +${targetPct}%.`); eng.ui?.alert?.(); return 'buy';
}
const isMl = (eng, plan) => !!plan?.posId && eng.mlId === plan.posId;
// 주문 직전 줄이기·키우기 고리가 이 주문 금액만 못 바꾸게 (막기(던짐·이유)는 그대로)
export function mlFix(eng) {
  if (typeof eng.brdKrw === 'function' && !eng.brdKrw.__ml) {
    const b0 = eng.brdKrw; eng.brdKrw = Object.assign(function (m, krw, plan = {}) {
      if (!isMl(eng, plan)) return b0.call(this, m, krw, plan);
      const ui = this.ui; try { this.ui = Object.create(ui || {}, { say: { value() {} } }); b0.call(this, m, krw, plan); } finally { this.ui = ui; } return krw; // 줄였다는 말이 사실과 달라지지 않게 조용히
    }, { __ml: 1 });
  }
  const b = eng.broker; if (b && typeof b.preBuy === 'function' && !b.__mlPre) {
    b.__mlPre = 1; const p0 = b.preBuy; b.preBuy = Object.assign(async (m, krw, px, plan) => { const g = await p0(m, krw, px, plan); return isMl(eng, plan) && g && typeof g === 'object' && +g.krw > krw ? { ...g, krw: undefined } : g; }, p0);
  }
}
function wrapPropose(P) {
  const p0 = P.propose; if (typeof p0 !== 'function' || p0.__ml) return;
  P.propose = Object.assign(async function (res, ...a) {
    if (!mlOn(this.cfg)) return res?.ml ? 'block' : p0.call(this, res, ...a);
    if (!res?.ml || res.decision !== 'BUY' || res.topUp) { this.log?.(`📏 ${res?.name || res?.market || ''}: 회의 4단계를 안 거친 매수라 안 삼 (${res?.via || 'meet'})`, 'GUARD'); return 'block'; } // 우회로 없음
    const t0 = Date.now(), out = await mlGo(this, res);
    try { this.fnProp?.(res, out); lvNote(this, res, out, t0); } catch { /* 기록만 */ } return out;
  }, p0, { __ml: 1 });
}
export function mlTick(eng, now = Date.now()) {
  if (roWatch() || eng?.roOn) return; const b = mlBook(), S = eng.bn?.markets, R = mlGrade(b.rows, eng, now); let ch = R !== b.rows; b.rows = R;
  if (S?.size > 50 && (now - b.bnAt > ML.bnMs || now < b.bnAt)) { const L = [...S].map(nm).sort(); if (L.join() !== b.bn.join()) b.bn = L; b.bnAt = now; for (const r of b.rows) if (r.bn == null) r.bn = L.includes(nm(r.m)) ? 1 : 0; ch = true; }
  if (ch) put(b, now);
}
export function mlInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__mlIn || typeof P.tick !== 'function') return; P.__mlIn = 1; const tk = P.tick, ca = P.closeAsk, sc = P.scout; let at = 0;
  wrapPropose(P);
  P.tick = Object.assign(function (...a) { try { ENG = this; wrapPropose(P); const n = Date.now(); if (n - at >= ML.everyMs || n < at) { at = n; mlTick(this, n); } } catch { /* 기록만 */ } return tk.apply(this, a); }, tk); // 다른 고리가 나중에 붙어도 이 길이 맨 바깥
  if (typeof ca === 'function') P.closeAsk = function (answer, ...a) { const pd = this.st?.pending; if (pd?.ai?.ml) { pd.krw = pd.ai.mo && pd.ai.k > 0 ? pd.ai.k : ML.krw; delete pd.split; delete pd.dca; this.mlId = pd.id; try { mlFix(this); } catch { /* 금액은 위에서 이미 고정 */ } } return ca.call(this, answer, ...a); };
  if (typeof sc === 'function') P.scout = async function (...a) { return mlOn(this.cfg) ? undefined : sc.apply(this, a); }; // 🚩 회의 전에 먼저 사기 없음
}

// ── 승격 관문 · 성적 (순수) ──
const per = v => (v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length * 1000) / 10 : null), stat = v => ({ n: v.length, win: v.length ? Math.round(v.filter(x => x > 0).length / v.length * 100) : null, per: per(v) });
export function mlProof(rows) { // 회의 관문을 통과한 코인의 1시간 뒤 결과 (비용 뺌)
  const last = new Map(), R = arr(rows).filter(r => r.ok && fin(r.y)).sort((a, b) => a.t - b.t).filter(r => { if (r.t - (last.get(r.m) ?? -Infinity) < 3600e3) return false; last.set(r.m, r.t); return true; }), v = R.map(r => r.y), h = v.length >> 1, S = [...v].sort((a, b) => b - a);
  const o = { ...stat(v), days: R.length ? Math.floor((R.at(-1).t - R[0].t) / 864e5) : 0, a: per(v.slice(0, h)), b: per(v.slice(h)), cut: per(S.slice(Math.ceil(v.length * ML_GATE.topPct / 100))) };
  const C = [['n', `통과 ${ML_GATE.n}건`, o.n >= ML_GATE.n, `${o.n}건`], ['d', `${ML_GATE.days}일`, o.days >= ML_GATE.days, `${o.days}일`], ['net', '비용 빼고 플러스', o.per > 0, o.per], ['a', '앞 절반 플러스', o.a > 0, o.a], ['b', '뒤 절반 플러스', o.b > 0, o.b], ['cut', `최상위 ${ML_GATE.topPct}% 빼도 플러스`, o.cut > 0, o.cut]];
  return { ...o, C, ok: C.every(c => c[2]) };
}
export function mlEngines(trades, sw, bn, mode = 'live') {
  const G = new Map(); for (const t of arr(trades)) if (!t?.gone && t.pct != null && fin(+t.pct) && (t.mode || 'dry') === mode) { const k = t.pid || t.at, g = G.get(k) || { m: t.market, via: t.via, ai: t.ai, v: [] }; g.v.push(+t.pct); G.set(k, g); }
  const X = { yj: [], ml: [], old: [], sw: arr(sw).filter(r => r.s === 'done' && fin(r.r)).map(r => ({ m: r.m, y: r.r })) };
  for (const g of G.values()) { const k = String(g.via || '').startsWith('tk:') ? 'yj' : g.ai?.ml ? 'ml' : isMeetVia(g.via) ? 'old' : null; if (k) X[k].push({ m: g.m, y: g.v.reduce((a, x) => a + x, 0) / g.v.length, t: g.ai?.bn }); }
  return Object.fromEntries(Object.entries(X).map(([k, L]) => { const T = x => bnTag(x.m, bn) ?? (fin(x.t) ? x.t : null), f = c => stat(L.filter(c).map(x => x.y)); return [k, { all: f(() => true), on: f(x => T(x) === 1), off: f(x => T(x) === 0), unk: L.filter(x => T(x) == null).length }]; }));
}
// ── 화면 ──
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), sg = v => (v == null ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString()}원`), cl = v => (v > 0 ? 'zup' : v < 0 ? 'zdn' : '');
export function mlCard(cfg, { art = '', badge = '' } = {}) {
  const b = mlBook(), on = mlOn(cfg), mo = moOn(cfg), g = mo ? moGate(b) : mlProof(b.rows), E = mlEngines(J.trades(), swBook().rows, b.bn, cfg?.mode || 'dry'), K = b.rows.slice(-8).reverse(), hm = t => new Date(t + 9 * 3600e3).toISOString().slice(11, 16);
  const tr = (ko, s) => `<tr><td>${ko}</td><td>${s.n}</td><td>${s.win == null ? '–' : `${s.win}%`}</td><td class="${cl(s.per)}">${sg(s.per)}</td></tr>`, T = [['yj', '유진'], ['ml', '회의 (새 4단계)'], ['old', '회의 (예전)'], ['sw', '스윙 (가상)']];
  return `<div class="zc"><div class="zh">${art}<h3>${mo ? '🪑 회의 매수' : '📏 회의 매수 4단계'}</h3>${badge}</div>${on ? '' : '<p class="empty">⚙ 설정에서 꺼서 예전 회의 규칙으로 사요.</p>'}<p class="note">${mo ? `한 번에 ${!g.ok ? `${won(ML.krw)}원씩` : cfg.meetKrw === 'risk' ? '비중대로' : `${won(+cfg.meetKrw >= 5000 ? +cfg.meetKrw : ML.krw)}원씩`} 사요. 4명 중 2명 이상 찬성하고 합계가 0.8을 넘어야 해요.` : `한 번에 ${won(ML.krw)}원만 사요. 팀 점수는 합계 한 줄만 보고, 직원별 점수는 기록만 해요.`}</p><p><b>🔒 증액 잠금</b> ${g.ok ? '관문을 다 넘었어요. 늘릴지는 대표님이 정해요.' : `관문 ${g.C.length}개 중 ${g.C.filter(c => !c[2]).length}개 남았어요.`}</p>`
    + `<div class="zp"><i style="width:${Math.min(100, g.n)}%"></i></div><table class="zt"><tr><th>관문</th><th>지금</th></tr>${g.C.map(([, ko, ok, v]) => `<tr><td>${ok ? '✅' : '⬜'} ${ko}</td><td class="${typeof v === 'string' ? '' : cl(v)}">${typeof v === 'string' ? v : sg(v)}</td></tr>`).join('')}</table><p class="note">관문을 통과한 코인의 1시간 뒤 값으로 재요. 손익은 1만원당, 비용은 뺐어요.</p>`
    + `<b>엔진별 성적</b><table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${T.map(([k, ko]) => tr(ko, E[k].all)).join('')}</table><details data-k="ml1"><summary>바이낸스 상장 · 비상장 나눠 보기</summary><table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${T.map(([k, ko]) => tr(`${ko} · 상장`, E[k].on) + tr(`${ko} · 비상장`, E[k].off)).join('')}</table>${T.some(([k]) => E[k].unk) ? '<p class="note">바이낸스 목록을 아직 못 받아 나누지 못한 거래가 있어요.</p>' : ''}</details>`
    + (K.length ? `<details data-k="ml2"><summary>최근 심사 기록</summary>${K.map(r => `<div class="zw"><div><b>${hm(r.t)} ${esc(nm(r.m))} ${r.ok ? '✅ 통과' : '안 삼'}</b><span class="${cl(r.y)}">${fin(r.y) ? `${r.y > 0 ? '+' : ''}${r.y}%` : ''}</span></div><small>${esc(r.w)}</small></div>`).join('')}</details>` : '') + '</div>';
}
