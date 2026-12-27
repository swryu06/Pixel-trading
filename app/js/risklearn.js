// 🛡 v228.99 리스크팀 규칙 공부 (코드 · AI 0원 · 그림자 → 증명 → 🧮 심판 → 실전 · 규칙마다 되돌림)
//  왜: 대표님 — 태오·민호·서진(코드 리스크 팀)은 정해진 규칙으로 막아요. 그 규칙이 정말 돈을 지켰는지 규칙마다 숫자로 보고,
//      막은 코인이 비용 빼고도 꾸준히 올랐던 '판단 규칙'만 증명 뒤 약하게 (걸림 → 아슬) 바꿔 보자
//  재료: 🔭 관망 성적표 줄 (holdbook · 회의 끝 기록 · 65분 뒤 30·60분 순수익 · 수수료+미끄러짐 왕복 이미 뺌)
//   · 줄마다 코드 리스크 팀이 본 규칙 (rh: 걸림 · rn: 아슬 · 점수판 rk 로 다시 셈 · 약하게 바꾸기 전 원래 규칙)
//   · 이유가 '그 규칙 하나뿐'인 관망 줄만 그 규칙 몫 (q) · 이유가 둘 이상(승우 코드 + 코드 리스크 팀 걸림 + 기준 아래 등)이면 어느 규칙에도 안 셈
//   · 🧱 '바로 위 저항'(resistance)은 rsoft.js 가 따로 맡음 → 여기선 안 셈
//  풀기 (막은 코인이 잘 됨): 30건↑ · 한국 날짜 3일↑ · 코인 8개↑ · 평균 > 0 · t > 1.5 · 앞·뒤 절반 모두 + ·
//   같은 기간 실제 회의 매수 평균 이상 (rsoft 와 같은 셈 rsProof) → 🧮 규리 심판(refOk 'rl:규칙') → 실전
//   실전: 그 규칙 '걸림' → '아슬' (태오·서진·민호 코드 · 코드 바닥 · 대기 작전 사전 점검 · 위원회 코드 상한 모두 같은 riskChecks) ·
//        도현·승우·리스크 위원회 AI 가 고른 그 코드도 관망 이유에서 뺌 (rsoft rsDrop 고리 · 다른 위험은 그대로)
//   ↩ 되돌림 (규칙마다): 그 규칙이 약해진 채 산 거래 20건↑ 평균 < 0 · t < −1 → 3일 예전 규칙 → 다시 연습 (그 뒤 새 줄만 셈)
//  잘 막음 (막은 코인이 나빴고, 그 규칙이 아슬로만 경고한 채 산 거래도 나빴음): 기록만 (📋·카드에 '잘 막음') · 실전에서 더 조이진 않음
//  절대 안 푸는 안전 규칙 (RL_HARD): 꼭대기 추격(은호: 추격 규칙은 그대로) · 호가 얇음·거래대금 없음(유동성 바닥) · BTC 급락 ·
//   유의 공지 · 데이터 충돌 · 손절 폭·예산·뉴스(민호 거절권) · 그 밖 손절·브레이커·동시 보유는 이 파일이 아예 안 봄
//   → 풀 수 있는 규칙은 판단 규칙 2개뿐 (RL_SOFT: 체결 매도 쏠림 · 하락 추세) · 나머지는 성적만 (📋 '고정' / '잘 막음')
//  ⚙ riskLearn 'auto'(기본) 위 전부 · 'shadow' 기록·성적만 (실전 안 함) · 'off' 예전 그대로 (기록 칸도 안 붙임)
import { load, save, settings } from './store.js';
import { refOk } from './labrf.js';
import { setRuleWeak, riskInp, riskRows, riskK, RULE_NEVER } from './codecrew.js';
import { RISK_KO } from './scorediag.js';
import { RS, rsProof, rsRevert, setRsX } from './rsoft.js';

export const RL = Object.freeze({ st: 'rlSt', minN: RS.minN, minDays: RS.minDays, minCoins: 8, t: RS.t, revN: RS.revN, revT: RS.revT, offDays: RS.offDays, memoMs: 10e3, baseMin: 5, goodT: -1.5, goodW: 10, slimMax: 1500 });
export const RL_SOFT = Object.freeze(['sell_pressure', 'downtrend']);
export const RL_HARD = Object.freeze([...new Set([...RULE_NEVER, 'chasing_top', 'thin_book', 'no_volume', 'btc_drop', 'notice', 'data_conflict', 'liquidity', 'news', 'stop_width', 'budget'])]);
export const RL_RULES = Object.freeze(['sell_pressure', 'downtrend', 'chasing_top', 'thin_book', 'no_volume', 'btc_drop', 'notice', 'data_conflict']);
export const RL_ID = Object.freeze({ sell_pressure: 'rlSell', downtrend: 'rlDown' }); // 🧪 연습 중인 길 id (영문·숫자만)
export const RL_KO = Object.freeze({ s: '연습', l: '실전', r: '쉬는 중', g: '잘 막음', f: '고정', o: '꺼짐' });
const fin = Number.isFinite;
const DAY = 86400e3;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
export const rlKo = c => RISK_KO[c] || c;
export const rlMode = cfg => (cfg?.riskLearn === 'off' ? 'off' : cfg?.riskLearn === 'shadow' ? 'shadow' : 'auto');
// 풀 수 있는 규칙인가 (안전 규칙 목록에 있으면 절대 아님)
export const rlSoft = c => RL_SOFT.includes(c) && !RL_HARD.includes(c);

// ── 줄 표시 (순수 · holdbook 이 회의 끝에 부름) ─────────────────────────
// 점수판 rk (코드 리스크 팀 입력 · 약하게 바꾸기 전) → { rh: 걸림, rn: 아슬 }
export function rlHits(rk) {
  if (!rk || typeof rk !== 'object') return null;
  const rr = riskRows(rk, riskK());
  return { rh: rr.filter(x => x.on).map(x => x.code), rn: rr.filter(x => x.near).map(x => x.code) };
}
// 관망 줄 이유 하나뿐인 규칙 (c: 이유 꼬리표 · rh: 코드 걸림) → 규칙 코드 | null
export function rlQ(c, rh) {
  const s = new Set([...(Array.isArray(c) ? c : []).filter(x => x !== 'nocode'), ...(Array.isArray(rh) ? rh : [])]);
  if (s.size !== 1) return null;
  const [x] = s;
  return RL_RULES.includes(x) ? x : null;
}

// ── 상태 · 실전 묶음 ─────────────────────────────────────────────────
export const rlState = () => { try { const s = load(RL.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const one = (st, c) => (st?.[c] && typeof st[c] === 'object' ? st[c] : {});
// 'shadow' · 'live' · 'rest' · 'fixed'(안전 규칙)
export function rlPhase(c, now = Date.now(), st = rlState()) {
  if (!rlSoft(c)) return 'fixed';
  const s = one(st, c);
  if (s.ph === 'rest' && fin(s.until) && now < s.until) return 'rest';
  return s.ph === 'live' ? 'live' : 'shadow';
}
const EMPTY = Object.freeze(new Set());
export function rlLiveSet(cfg, now = Date.now(), st = rlState()) {
  if (rlMode(cfg) !== 'auto') return EMPTY;
  const L = RL_SOFT.filter(c => rlSoft(c) && rlPhase(c, now, st) === 'live');
  return L.length ? new Set(L) : EMPTY;
}
// 코드 리스크 팀 고리 (설정·상태 10초 기억 · 실패하면 예전 규칙)
let memo = { at: 0, set: EMPTY };
export const rlMemoReset = () => { memo = { at: 0, set: EMPTY }; };
export function rlNow(now = Date.now()) {
  if (now - memo.at > RL.memoMs || now < memo.at) { let set = EMPTY; try { set = rlLiveSet(settings() || {}, now); } catch { set = EMPTY; } memo = { at: now, set }; }
  return memo.set;
}
setRuleWeak(() => { const s = rlNow(); return s.size ? s : null; });

// AI(도현·승우·위원회)가 고른 약해진 규칙 코드를 관망 이유에서 뺌 (rsoft rsDrop 안에서 · 실전일 때만)
export function rlDrop(j, pick, cfg, now = Date.now()) {
  if (!j || !Array.isArray(j.risk_codes)) return null;
  const L = rlLiveSet(cfg, now); if (!L.size) return null;
  const hit = [...new Set(j.risk_codes.filter(c => L.has(c) && rlSoft(c)))];
  // 증명은 '그 규칙 하나로만' 막은 줄 → 약해진 규칙 둘 이상(🧱 저항 포함)을 한꺼번에 빼서 매수로 바뀌지 않게 하나일 때만
  if (hit.length !== 1 || j.risk_codes.includes('resistance')) return null;
  j.risk_codes = j.risk_codes.filter(c => !hit.includes(c));
  j.rlc = [...new Set([...(Array.isArray(j.rlc) ? j.rlc : []), ...hit])];
  const ko = hit.map(c => `'${rlKo(c)}'`).join('·');
  return { rl: 1, codes: hit, ko, say: `🛡 ${ko} 약함 (리스크팀 규칙 공부: 막은 코인이 비용 빼고 남는다고 증명돼 아슬로만 셈)` };
}
// AI 에게 보여 줄 한 줄 (실전 · 이 후보에 그 규칙이 걸렸을 때만)
export function rlNote(pick, cfg, now = Date.now()) {
  const L = rlLiveSet(cfg, now); if (!L.size || !pick) return '';
  let on = [];
  try { const rr = riskRows(riskInp(pick, !!pick.sf, {}), riskK()).filter(r => r.on); on = rr.length === 1 && L.has(rr[0].code) ? [rr[0].code] : []; } catch { on = []; } // 코드 쪽과 같이: 유일한 걸림일 때만
  return on.length ? `\n🛡 ${on.map(c => `'${rlKo(c)}'`).join('·')}: 리스크팀 규칙 공부로 약해진 규칙 → 이것만으로는 관망 이유가 안 돼요 (다른 위험은 그대로 보세요)` : '';
}
setRsX({ drop: rlDrop, note: rlNote });

// ── 증명 · 되돌림 · 잘 막음 (순수: 🔭 관망 성적표 줄) ────────────────────
const isQ = c => r => r.q === c && r.k !== 'buy';
const isL = c => r => Array.isArray(r.rl) && r.rl.includes(c);
export const rlRowsOf = (rows, c, since = 0) => (rows || []).filter(r => r && isQ(c)(r) && !r.b && fin(r.g?.[1]) && r.at >= since);
// 같은 기간 실제 회의 매수 평균 (산 줄 x) · 모자라면 fb (7일 실제 거래 평균)
export function rlBase(rows, since = 0, fb = null) {
  const v = (rows || []).filter(r => r && r.b && fin(r.x) && r.at >= since).map(r => r.x);
  return v.length >= RL.baseMin ? r3(mean(v)) : fb;
}
export function rlProof(rows, c, since = 0, base = null) {
  const P = rsProof(rows, since, base, isQ(c)), coins = new Set(rlRowsOf(rows, c, since).map(r => r.m)).size;
  return { ...P, coins, pass: P.pass && coins >= RL.minCoins };
}
export const rlRevert = (rows, c, since = 0) => rsRevert(rows, since, isL(c));
export function rlGood(rows, c, since = 0) {
  const P = rsProof(rows, since, null, isQ(c));
  const w = (rows || []).filter(r => r && r.b && fin(r.x) && r.at >= since && ((Array.isArray(r.rn) && r.rn.includes(c)) || isL(c)(r))).map(r => r.x), wm = mean(w);
  return { n: P.n, m: P.m, t: P.t, wn: w.length, wm: r3(wm), good: P.n >= RL.minN && P.m < 0 && fin(P.t) && P.t < RL.goodT && w.length >= RL.goodW && wm < 0 };
}

// 한 걸음 (채점 뒤): 규칙마다 쉼 끝 → 연습(새로 셈) · 연습 증명 + 심판 → 실전 · 실전 나쁨 → 3일 쉼 · 잘 막음 표시. 바뀐 말 []
export function rlStep(cfg, rows, fb = null, now = Date.now()) {
  const mode = rlMode(cfg); if (mode === 'off') return [];
  const st = rlState(), says = []; let ch = false;
  for (const c of RL_RULES) {
    const s = { ...one(st, c) }, ko = rlKo(c);
    if (!s.since) { s.since = now; st[c] = s; ch = true; }
    if (rlSoft(c) && s.ph === 'rest' && fin(s.until) && now >= s.until) { st[c] = { ph: 'shadow', since: s.until }; ch = true; says.push(`🛡 '${ko}' 완화: ${RL.offDays}일 쉼 끝 → 다시 연습 (새로 셈)`); continue; }
    const ph = rlPhase(c, now, st);
    if (ph === 'shadow' || ph === 'fixed') {
      const G = rlGood(rows, c, s.since);
      if (G.good && !s.good) { st[c] = { ...s, good: now }; ch = true; says.push(`🛡 '${ko}' 잘 막는 규칙: 막은 ${G.n}건 평균 ${sg(G.m)} (t ${G.t}) · 경고만 한 매수 ${G.wn}건 ${sg(G.wm)} (기록만 · 더 조이진 않음)`); }
      else if (!G.good && s.good) { const x = { ...s }; delete x.good; st[c] = x; ch = true; }
      if (ph === 'fixed' || mode !== 'auto') continue;
      const P = rlProof(rows, c, s.since, rlBase(rows, s.since, fb));
      if (!P.pass) continue;
      if (!refOk(`rl:${c}`, () => ({ rows: rlRowsOf(rows, c, s.since).map(r => ({ m: r.m, at: r.at, v: r.g[1] })) }), { ko: `🛡 ${ko} 완화`, now })) continue; // 🧮 심판 보류 → 연습 그대로
      st[c] = { ph: 'live', since: s.since, liveAt: now, proof: { n: P.n, d: P.days, c: P.coins, m: P.m, t: P.t } }; ch = true;
      says.push(`🛡 '${ko}' 완화 증명 (${P.n}건 · ${P.days}일 · 코인 ${P.coins}개 · 평균 +${P.m}% · t ${P.t}) → 실전: 이 규칙은 걸림 대신 아슬 (다른 위험은 그대로)`);
    } else if (ph === 'live') {
      const R = rlRevert(rows, c, s.liveAt || 0); // 되돌림은 ⚙ 와 심판과 상관없이 늘 봄
      if (!R.bad) continue;
      st[c] = { ph: 'rest', since: s.since, until: now + RL.offDays * DAY, rev: { n: R.n, m: R.m, t: R.t, at: now } }; ch = true;
      says.push(`🛡 '${ko}' 완화로 산 거래 ${R.n}건 평균 ${R.m}% (t ${R.t}) → ${RL.offDays}일 예전 규칙`);
    }
  }
  if (ch) { save(RL.st, st); rlMemoReset(); }
  return says;
}
// 산 뒤에 표시 (대기 작전 등 회의 뒤 매수): 그 시각 실전이던 약한 규칙이 걸렸던 줄
export function rlMark(row, cfg, st = rlState()) {
  if (!Array.isArray(row?.rh) || rlMode(cfg) !== 'auto') return null;
  if (row.rh.length !== 1) return null; // 코드는 유일한 걸림일 때만 풀림 (codecrew riskRows)
  const L = rlLiveSet(cfg, row.at, st), rl = row.rh.filter(c => L.has(c) && row.at >= (+one(st, c).liveAt || 0));
  return rl.length ? rl : null;
}

// ── 요약 (순수 · 서버가 계산 → 폰) ─────────────────────────────────────
// r: [규칙, 막은 수, 평균, t, 날짜, 코인, 상태(s·l·r·g·f), 실전 산 수, 실전 평균, 쉼 끝] · b: 비교 평균
export function rlSum(cfg = {}, now = Date.now(), rows = [], fb = null) {
  const st = rlState(), mode = rlMode(cfg);
  const r = RL_RULES.map(c => {
    const s = one(st, c), since = +s.since || 0, ph = rlPhase(c, now, st), P = rlProof(rows, c, since, rlBase(rows, since, fb));
    const R = ph === 'live' ? rlRevert(rows, c, +s.liveAt || 0) : null;
    const tag = mode === 'off' ? 'o' : ph === 'live' && mode === 'auto' ? 'l' : ph === 'rest' ? 'r' : s.good ? 'g' : ph === 'fixed' ? 'f' : 's';
    return [c, P.n, P.m, P.t, P.days, P.coins, tag, R ? R.n : 0, R ? R.m : null, ph === 'rest' && fin(s.until) ? s.until : 0];
  });
  return { md: mode, b: rlBase(rows, 0, fb), r };
}
const nOr = v => (v != null && fin(+v) ? +v : null);
const nn = v => Math.max(0, Math.round(+v || 0));
export function rlIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.r)) return null;
  const r = M.r.slice(0, RL_RULES.length).filter(x => Array.isArray(x) && RL_RULES.includes(x[0])).map(x => [x[0], nn(x[1]), nOr(x[2]), nOr(x[3]), nn(x[4]), nn(x[5]), Object.keys(RL_KO).includes(x[6]) ? x[6] : 's', nn(x[7]), nOr(x[8]), nn(x[9])]);
  return { md: ['auto', 'shadow', 'off'].includes(M.md) ? M.md : 'auto', b: nOr(M.b), r };
}

// ── 글 (📋 줄 · 카드 · 🆕 kit) ─────────────────────────────────────────
// 증명까지 (쉬운 말)
export function rlTo(x) {
  const [, n, , t, d, co, tag, ln, lm, u] = x;
  if (tag === 'o') return '⚙ 끔';
  if (tag === 'f' || tag === 'g') return '안전 규칙 (안 풂 · 성적만)';
  if (tag === 'l') return `되돌림 점검 ${ln}/${RL.revN}건 ${sg(lm)}`;
  if (tag === 'r') return `~${u ? md(u) : '—'} 예전 규칙`;
  const need = [n < RL.minN && `${n}/${RL.minN}건`, d < RL.minDays && `${d}/${RL.minDays}일`, co < RL.minCoins && `코인 ${co}/${RL.minCoins}`].filter(Boolean);
  return need.length ? need.join(' · ') : `t ${t ?? '—'} / ${RL.t} · 평균 +·앞뒤 절반 +·심판`;
}
export const RL_WAIT = '🛡 리스크팀 규칙 성적: 서버 값 기다리는 중';
export function rlLine(S) {
  if (!S) return '';
  if (S.md === 'off') return '🛡 리스크팀 규칙 공부: ⚙ 끔 (예전 규칙)';
  const cnt = k => S.r.filter(x => x[6] === k).length;
  const near = S.r.filter(x => x[6] === 's').sort((a, b) => b[1] - a[1])[0];
  return `🛡 리스크팀 규칙 공부${S.md === 'shadow' ? ' (⚙ 기록만)' : ''}: 실전 ${cnt('l')} · 연습 ${cnt('s')} · 쉬는 중 ${cnt('r')} · 잘 막음 ${cnt('g')}${near ? ` · 가장 가까운 '${rlKo(near[0])}' ${rlTo(near)}` : ''}`;
}
export const rlHtml = S => { try { const t = rlLine(S); return t ? `<p class="note risklearn">${esc(t)}</p>` : ''; } catch { return ''; } };
export const RL_RULE = `막은 코인 성적: 코드 리스크 팀(태오·서진·민호) 규칙이나 AI 위험 코드 '하나만'으로 관망한 회의 후보를 그때 샀다면 60분 뒤 얼마였는지 비용(수수료+미끄러짐 왕복) 빼고 채점해요 (이유가 둘 이상이면 어느 규칙에도 안 셈). 판단 규칙(체결 매도 쏠림·하락 추세)만 ${RL.minN}건↑ · ${RL.minDays}일↑ · 코인 ${RL.minCoins}개↑ · 평균 + · t > ${RL.t} · 앞뒤 절반 + · 같은 기간 실제 매수 평균 이상 · 🧮 심판 통과면 실전 (그 규칙은 걸림 대신 아슬). 실전 뒤 그 규칙이 약해진 채 산 거래 ${RL.revN}건↑ 평균 − · t < ${RL.revT} 면 ${RL.offDays}일 예전 규칙. 꼭대기 추격·호가 얇음·거래대금 없음·BTC 급락·유의 공지·데이터 충돌·손절·예산은 절대 안 풀어요 (성적만 · '잘 막음'도 기록만).`;
export function rlCard(S, srv = false) {
  if (srv && !S) return '<p class="empty">서버 값 기다리는 중</p>';
  if (!S) return '<p class="empty">아직 기록이 없어요</p>';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const L = [`<p class="note"><b>${esc(rlLine(S))}</b>${S.b != null ? ` · 비교: 실제 회의 매수 평균 <span class="${cls(S.b)}">${sg(S.b)}</span>` : ''}</p>`];
  L.push(`<table class="sb"><tr><th>규칙</th><th>막은 수</th><th>막은 뒤 평균</th><th>상태</th><th>증명까지</th></tr>${S.r.map(x => `<tr><td>${esc(rlKo(x[0]))}</td><td>${x[1]}</td><td class="${cls(x[2])}">${sg(x[2])}${x[3] != null ? ` <small>t ${x[3]}</small>` : ''}</td><td>${esc(RL_KO[x[6]] || x[6])}</td><td><small>${esc(rlTo(x))}</small></td></tr>`).join('')}</table>`);
  L.push(`<p class="note muted">${esc(RL_RULE)}</p>`);
  return L.join('');
}
// 🆕 kit 한 줄 [상태, 숫자]
export function rlKit(S) {
  if (!S) return ['—', '아직 없음'];
  if (S.md === 'off') return ['⚙ 끔', '예전 규칙'];
  const live = S.r.filter(x => x[6] === 'l').map(x => rlKo(x[0])), top = S.r.filter(x => x[6] === 's').sort((a, b) => b[1] - a[1])[0];
  return [live.length ? `🟢 실전 ${live.join('·')}` : S.md === 'shadow' ? '기록만' : '연습', top ? `${rlKo(top[0])} ${rlTo(top)}` : `잘 막음 ${S.r.filter(x => x[6] === 'g').length}`];
}
