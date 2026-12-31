// 🏅 v228.180 다인 통과 넓힘 (대표님: "다인은 기본이 매수 · 반대가 너무 심할 때만 반대 · 아니면 크기를 줄여서")
//  누구: 다인까지 온 회의 후보 전부 (점수 문턱 없음) · 크기 = 다인 반대 강도(확신): <40 ×1 · 40~59 ×0.75 · 60~79 ×0.5 · 80↑ 안 삼(회의 끝 · 예전 그대로)
//  심각한 이유(아래 dpSerious)는 그대로 멈춤 · 배수는 한 번만 (꼬리표 dp + dpk · 💪·🛎·⚖ 는 둘 다 뗌) · 쉼은 dp 꼬리표 거래 전부로 셈 · 기록: 다인 '안 삼'이었던 것(would) vs 실제
// 🏅 v228.175 고득점 다인 통과 (대표님: "가산점이나 압도적 점수인 애들은 다인이 관망 덜 하게 · 웬만한 이유 아니면 통과하게")
//  왜: 일주일 가까이 회의 매수 0 · 점수 +4.44 · +4.19 · +3.86 후보가 '다인 관망 (확신 32~40) · 바로 위 저항·매도벽' 하나로 끝남
//  누구: 회의 점수판 합계(카드 점수 · 🏅 점수 가산과 같은 자 = 합계 − 영점 몫) ≥ 3.0 (점수 가산 3점↑ 칸과 같음)
//  무엇: 다인이 관망(HOLD·회피)이면 회의를 끝내지 않고 리스크 위원회 → 승우로 넘김 (리스크·승우·주문 그대로 · 승우는 여전히 안 살 수 있음)
//        사면 크기 ×0.5 (다른 크기 배수와 곱함 · 최소 주문 6,000원 · 한도는 엔진 그대로) · 꼬리표 pos.ai.dp = 1
//  ⛔ 그래도 멈추는 '심각한 이유' (dpSerious):
//   1 빗썸 유의·투자유의·경고·거래지원 종료 (market.js warnBlock · 업비트 유의) · 큰 악재 뉴스(거부권 hv) · 다인 '유의·종료 공지'(notice) · 글에 공지·상폐·거래지원 종료
//   2 ⛔ 입뺀 '형편없는 코인' 기준 (inspterr.js flagsOf · terrible: 극단 1개 또는 숫자로 본 심한 위험 2개↑ · 비율 한도 넘으면 3개↑)
//   3 다인 확신 ≥ 70 인 관망·회피 + 구체적인 단단한 위험 칸 (DP_HARD: 공지 · BTC 급락 · 호가 얇음 · 하락 추세 · 꼭대기 추격 · 매도 쏠림 · 데이터 충돌)
//   4 다인 감사가 막은 후보 (증명된 '안 사기' = 입뺀이 이미 형편없음으로 본 것)
//   5 막는 관문(하루 손실 · 브레이커 · 멈춤 · 공지 · 한 코인 한도 · 현금 · 손절 너무 멂 · 호가 차이)은 엔진이 그대로 봄 (이 장치는 안 건드림)
//  ✅ 멈추지 않는 보통 이유: '바로 위 저항·매도벽'(목표 바닥 아래 매도벽 포함) · '거래대금 없이 오름' · 확신 70 아래 관망 · 뉴스 경고(막지 않음) · 확신 70 아래의 다른 위험 칸
//  ↩ 스스로 지키기: 이 꼬리표 실전·가상 거래 최근 15건(8건↑) 수익률 합 < 0 → 3일 쉼 (다인 말 한 줄 · 📋 장치 현황판 '쉼') → 다시 (그 뒤 거래만 셈)
//  ⚙ dainPass 'live'(기본) · 'off' 예전 그대로 · 엔진에는 simpass installSp 자리에서 붙음 (engine.js·broker.js·notify.js 안 바꿈)
import { load, save } from './store.js';
import { flagsOf, terrible, winRead } from './inspterr.js';
import { S4_EXC_TXT } from './strong4.js';
import { warnBlock } from './market.js';

export const DPS = Object.freeze({ bands: Object.freeze([[40, 1], [60, 0.75], [80, 0.5]]) /* v228.180 반대 강도 < 문턱 → 배수 · 80↑ 안 삼 */, lo: 3.0 /* = 🏅 점수 가산 3점↑ 칸 (scorebonus SB.lo · 테스트가 같은지 봄) */, k: 0.5, conf: 70, n: 15, minN: 8, sumMin: 0, offMs: 3 * 86400e3, st: 'dainPassSt', keep: 60, minKRW: 6000 });
// 확신 70↑ 이면 멈추는 단단한 위험 칸 (agents RISKS) · resistance(바로 위 저항·매도벽) · no_volume(거래대금 없이 오름)은 보통 이유
export const DP_HARD = Object.freeze({ notice: '유의·종료 공지', btc_drop: 'BTC 급락', thin_book: '호가 얇음·밀림 큼', downtrend: '하락 추세', chasing_top: '꼭대기 추격', sell_pressure: '체결 매도 쏠림', data_conflict: '데이터 충돌', market_weak: '시장 전체 약세' });
const DP_SOFT = Object.freeze({ resistance: '바로 위 저항·매도벽', no_volume: '거래대금 없이 오름' });
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(+v).toFixed(2)}`;
const won = v => Math.round(+v || 0).toLocaleString();
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
const rtOf = cfg => { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; };
export const dpMode = cfg => (cfg?.dainPass === 'off' ? 'off' : 'live');
// v228.180 반대 강도(다인 확신) → 크기 배수 · null = 안 삼 (80↑) · 확신 모르면 ×0.5
export const dpK = c => { if (c == null || !fin(+c)) return DPS.k; for (const [lt, k] of DPS.bands) if (+c < lt) return k; return null; };

// ── 상태 { day: { k, n, m: [] }, log: [], off?: { until, at, n, s }, from } ─────
let ST = null;
export function dpState() {
  if (ST) return ST;
  try { const s = load(DPS.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.log)) ST.log = [];
  return ST;
}
const stSave = () => { try { if (ST) { ST.log = ST.log.slice(-DPS.keep); save(DPS.st, ST); } } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _dpReset = () => { ST = null; };

// ── 자격 (순수): 카드 점수 = 합계 − 영점 몫 (🏅 점수 가산 sbApply 와 같은 자) ─────
export const dpScore = row => (!row || row.ai0 || row.pre || !fin(+row.total) ? null : r2(+row.total - (fin(+row.zcT) ? +row.zcT : 0)));
export const dpElig = row => !!row && typeof row === 'object'; // v228.180 점수 문턱 없음 (다인까지 온 후보 전부 · DPS.lo 는 예전 기록용)

// ── 스스로 지키기 ─────
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const mOk = (t, mode) => !mode || (t?.mode || 'dry') === mode;
export const dpTrades = (trades = [], mode = null, from = 0) => (trades || []).filter(t => t && !t.gone && t.ai?.dp && fin(+t.pct) && mOk(t, mode) && tOpen(t) >= from).sort((a, b) => tOpen(a) - tOpen(b));
export function dpGuard(st, trades = [], { now = Date.now(), mode = null } = {}) {
  const says = [];
  if (st.off && !(now < +st.off.until)) { st.from = +st.off.until; delete st.off; says.push('🏅 고득점 다인 통과: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'); }
  if (!st.off) {
    const last = dpTrades(trades, mode, +st.from || 0).slice(-DPS.n), s = last.reduce((a, t) => a + +t.pct, 0);
    if (last.length >= DPS.minN && s < DPS.sumMin) { st.off = { until: now + DPS.offMs, at: now, n: last.length, s: r2(s) }; says.push(`↩ 🏅 고득점 다인 통과: 넘겨서 산 최근 ${last.length}건 합 ${sg(s)}% < 0 → 3일 쉼 (다인 관망이면 예전처럼 멈춤)`); }
  }
  return says;
}
export function dpPhase(cfg, now = Date.now(), st = dpState()) {
  if (dpMode(cfg) === 'off') return 'off';
  if (st.off && now < +st.off.until) return 'rest';
  return 'live';
}
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
// 다인 감사(inspect.js) 자리: ⚙ 입뺀 장치(inspTerr)가 꺼져 있어도 이 후보는 '형편없음'만 막음 (실전일 때 · 쉼 아님)
//  v228.180: 감사 막음은 그대로 멈춤 → 감사를 '형편없음만'으로 누그러뜨리는 건 예전 고득점(3.0↑)만 (점수 문턱 없는 넓힘에 안 퍼짐)
export const dpHi = row => { const t = dpScore(row); return t != null && t >= DPS.lo - 1e-9; };
export const dpInsp = (cfg, row, now = Date.now()) => { try { return dpMode(cfg) !== 'off' && cfg?.mode !== 'hand' && dpHi(row) && dpPhase(cfg, now) === 'live'; } catch { return false; } };

// ── 심각한 이유 (순수에 가까움) → 이유 글 | '' ─────
//  o: { z, dp, warn (유의 글), hv, held, flags ([{ id, ko, sev }]), tight }
const noticeRe = () => { try { return S4_EXC_TXT.find(([, ko]) => ko === '공지·유의')?.[0] || /거래 ?지원 ?종료|상장 ?폐지|상폐/; } catch { return /거래 ?지원 ?종료|상장 ?폐지|상폐/; } }; // 💪 strong4 와 같은 글 찾기 (부정·가정 말 뒤는 아님)
export function dpSerious(o = {}) {
  const z = o.z || {}, dd = o.dp?.d || {};
  if (o.warn) return String(o.warn);
  if (o.hv) return '큰 악재 뉴스';
  if (o.held) return '다인 감사가 막음';
  const codes = (Array.isArray(z.risk_codes) ? z.risk_codes : []).filter(c => typeof c === 'string');
  if (codes.includes('notice')) return '유의·종료 공지';
  const txt = [z.summary, z.thesis, z.risk_evidence, z.bear_best, ...(Array.isArray(dd.warn) ? dd.warn : [])].filter(x => typeof x === 'string').join(' \n ').slice(0, 4000);
  if (noticeRe().test(txt)) return '공지·유의';
  const fl = Array.isArray(o.flags) ? o.flags : [];
  if (fl.length && terrible(fl, !!o.tight)) return `형편없음: ${fl.map(f => f.ko).join('·')}`.slice(0, 60);
  const c = dpConf(z, o.dp), hard = codes.filter(k => DP_HARD[k]);
  if (c != null && c >= DPS.conf && hard.length) return `확신 ${c}% · ${hard.map(k => DP_HARD[k]).join('·')}`;
  return '';
}
export const dpConf = (z, dp) => { const v = fin(+z?.conviction) && z?.conviction !== null ? +z.conviction : fin(+dp?.d?.conf) && dp?.d?.conf !== null ? +dp.d.conf : null; return v == null ? null : Math.round(v <= 1 && v > 0 ? v * 100 : v); };
// 보통 이유 한 줄 (말용)
export function dpWhy(z, dp, rk = null) {
  const codes = (Array.isArray(z?.risk_codes) ? z.risk_codes : []).filter(c => typeof c === 'string');
  let k = ''; try { k = typeof rk === 'function' ? rk(codes) : ''; } catch { k = ''; }
  if (!k) k = codes.map(c => DP_SOFT[c] || DP_HARD[c] || c).join('·');
  if (!k && dp?.d?.hold) k = DP_SOFT.resistance;
  if (!k) { const c = dpConf(z, dp); k = c != null ? `확신 ${c}%` : '근거 약함'; }
  return k.slice(0, 40);
}

// ── 회의 자리 (agents · 다인 계획·💪·📝 뒤에도 관망일 때) → { q, warn, say } | null ─────
//  o: { z, dp, top (점수판 줄), pick, cfg, io, hv, held, table (숫자표), rk (위험 칸 → 글), now }
export function dpTry(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), z = o.z;
  if (!z || z.verdict === 'BUY' || dpMode(cfg) === 'off' || cfg.mode === 'hand') return null;
  if (z.wait || o.dp?.d?.decision === 'WAIT') return null; // 🪝 대기 (관망 아님 · 대기 작전이 봄)
  if (!dpElig(o.top)) return null;
  const t = dpScore(o.top), nm = o.pick?.name || o.pick?.market || o.top?.name || '', mk = String(o.pick?.market || o.top?.market || '');
  const say = s => { try { o.io?.say?.('INSP', s); } catch { /* 말만 */ } };
  let warn = ''; try { warn = (w => (/종목$/.test(w) ? w : ''))(warnBlock(mk, now) || ''); } catch { warn = ''; }
  if (!warn && o.upWarn) warn = String(o.upWarn);
  let flags = [], tight = false;
  try { if (o.table && typeof o.table === 'object') { flags = flagsOf(o.table, o.pick, { warn: '' }); tight = winRead().tight; } } catch { flags = []; }
  const ser = dpSerious({ z, dp: o.dp, warn, hv: !!o.hv, held: !!o.held, flags, tight });
  if (ser) { say(`🏅 ${nm}: ${ser}라 다인 관망 그대로`); return null; }
  const st = dpState();
  const g = dpGuard(st, jTrades(), { now, mode: cfg.mode || 'dry' }); if (g.length) { stSave(); for (const s of g) say(s); }
  if (dpPhase(cfg, now, st) === 'rest') return null;
  const why = dpWhy(z, o.dp, o.rk), c = dpConf(z, o.dp), k0 = dpK(c), k = k0 != null && z.verdict === 'AVOID' ? Math.min(k0, 0.5) : k0; // 🙅 회피면 최소 ×0.5 (대표님 v228.181)
  if (k == null) { say(`🏅 ${nm}: 다인 반대 강도 ${c} (80↑)라 관망 그대로`); return null; }
  const dk = kd(now); if (!st.day || st.day.k !== dk) st.day = { k: dk, n: 0, m: [] };
  st.day.n = (+st.day.n || 0) + 1; if (Array.isArray(st.day.m) && !st.day.m.includes(mk)) st.day.m.push(mk);
  st.log.push({ at: now, m: mk, ...(t != null ? { t } : {}), ...(c != null ? { c } : {}), k, wh: 'N' /* 예전이면 안 삼 (would) · 실제는 journal ai.dp·dpk */, w: why }); stSave();
  const codes = (Array.isArray(z.risk_codes) ? z.risk_codes : []).filter(x => typeof x === 'string').slice(0, 8);
  const line = `🔍 다인: ${nm} 관망 · 반대 강도 ${c ?? '?'} → ×${k}로 줄여서 통과 (이유: ${why})`;
  say(line);
  return { q: { t, v: z.verdict, ...(c != null ? { c } : {}), k, w: why, ...(codes.length ? { cs: codes } : {}) }, warn: `🏅 다인 반대 강도 ${c ?? '?'} → 관망 넘음 (이유: ${why}) → 리스크 위원회·승우가 정함 (사면 ×${k})`, say: line };
}
// 꼬리표 (agents 마지막 return · 승우가 샀을 때만) · prev: 다른 꼬리표 묶음 ({ ai }) · 크기는 주문 직전 ×0.5 (곱함)
export function dpTag(z, a, bh, prev = {}, out = {}) {
  if (!z?.dp || !a || a.decision !== 'BUY' || bh) return {};
  const k = +z.dp.k; // v228.180 반대 강도 배수 (없으면 예전 ×0.5)
  return { dpz: 1, ai: { ...((prev && prev.ai) || out?.ai || {}), dp: 1, ...(fin(k) && k > 0 && k <= 1 ? { dpk: k } : {}) } };
}
// 주문 직전 크기 (결재 카드 pd): 지금 크기 × 0.5 (다른 배수와 곱함) · 6,000원 아래면 6,000원 (원래보다 크게는 안 함) · 맛보기·직접 주문은 그대로
export function dpShrink(pd, cfg = {}) {
  if (!pd || !pd.ai?.dp || pd.dpDone) return null;
  pd.dpDone = 1;
  if (pd.probe || cfg.mode === 'hand') return null;
  if (pd.ai.mf || pd.ai.wm || pd.ai.s4) return null; // 🔧 검토: 🛎 바닥 ×0.3 · ⚖ 구제 · 💪 ×1 이 크기를 정함 (겹쳐 곱하지 않음 · 그 장치들은 꼬리표 dp 도 뗌)
  const k0 = +pd.ai.dpk, k = fin(k0) && k0 > 0 && k0 <= 1 ? k0 : DPS.k; // v228.180 반대 강도 배수 (한 번만)
  if (k >= 1) return { krw: +pd.krw || 0, tot: +pd.krw || 0, k: 1 };
  const loss = krw => { const v = Math.round(krw * ((+pd.stopPct || 0) + rtOf(cfg)) / 100), o = +pd.maxLossKRW; return fin(o) && o > 0 ? Math.min(o, v) : v; };
  if (pd.dca && +pd.dca.S > 0) {
    const S = +pd.dca.S, S1 = Math.floor(S * k), f = S1 / S;
    if (!(S1 > 0) || S1 >= S) return { krw: S, tot: S, k: 1 };
    const k1 = Math.floor(+pd.dca.k1 * f), k2 = Math.floor(+pd.dca.k2 * f);
    if (k1 >= 5000 && k2 >= 5000) { pd.dca = { ...pd.dca, S: S1, k1, k2 }; pd.krw = k1; } else { delete pd.dca; pd.krw = Math.max(S1, Math.min(S, DPS.minKRW)); }
    const krw0 = pd.dca ? S1 : pd.krw;
    pd.maxLossKRW = loss(krw0);
    return { krw: krw0, tot: S, k: r2(krw0 / S) };
  }
  const tot = (+pd.krw || 0) + (+pd.split?.rest || 0);
  if (!(tot > 0)) return null;
  let krw = Math.floor(tot * k);
  if (krw < DPS.minKRW) krw = Math.min(tot, DPS.minKRW);
  if (!(krw > 0) || krw >= tot) return { krw: tot, tot, k: 1 };
  if (pd.split?.rest > 0) { const f = krw / tot, first = Math.floor(pd.krw * f); pd.split.rest = Math.floor(krw - first); pd.krw = first; } else pd.krw = krw;
  pd.maxLossKRW = loss(krw);
  try { const q = Array.isArray(pd.humanQA) ? pd.humanQA[0] : null; if (q && typeof q.q === 'string') q.q += ` · 🏅 다인 통과 ×${r2(krw / tot)} (${won(krw)}원)`; } catch { /* 글만 */ }
  return { krw, tot, k: r2(krw / tot) };
}

// ── 엔진에 붙이기 (simpass installSp 자리 · engine.js 안 바꿈) ─────
export function dpInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.dpInst) return;
  P.dpInst = 1;
  const o = P.approveNow; if (typeof o !== 'function') return;
  P.approveNow = async function (...a) {
    try { const pd = this.st?.pending; if (pd?.ai?.dp && !pd.dpDone) { const r = dpShrink(pd, this.cfg || {}); if (r && r.k < 1) this.log?.(`🏅 ${pd.name || pd.market}: 다인 통과 ×${r.k} → ${won(r.tot)}원 → ${won(r.krw)}원`, 'GUARD'); } } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  };
}

// ── 요약 (서버 → 폰 · 숫자만) · 한 줄 ─────
export function dpSum(cfg = {}, now = Date.now(), o = {}) {
  const st = dpState(), mode = cfg?.mode || 'dry';
  const T = dpTrades(Array.isArray(o.trades) ? o.trades : jTrades(), mode, +st.from || 0).slice(-DPS.n), s = T.reduce((a, t) => a + +t.pct, 0);
  const d = st.day && st.day.k === kd(now) ? +st.day.n || 0 : 0;
  return { ph: dpPhase(cfg, now, st), ...(st.off && now < +st.off.until ? { u: +st.off.until, rn: st.off.n, rs: st.off.s } : {}), d, n: T.length, s: r2(s) };
}
export function dpIn(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : 0), c = v => Math.max(0, Math.round(n(v)));
  return { ph: ['live', 'rest', 'off'].includes(x.ph) ? x.ph : 'live', ...(n(x.u) > 0 ? { u: n(x.u), rn: c(x.rn), rs: n(x.rs) } : {}), d: c(x.d), n: c(x.n), s: n(x.s) };
}
export function dpLine(x) {
  if (!x) return '';
  const ph = x.ph === 'off' ? ' · ⚙ 끔' : x.ph === 'rest' ? ` · 쉼${x.u ? ` ~${md(x.u)}` : ''} (최근 ${x.rn}건 합 ${sg(x.rs)}%)` : '';
  return `🏅 고득점 다인 통과: 오늘 통과 ${x.d} · 성적 ${x.n ? `${x.n}건 합 ${sg(x.s)}%` : '아직 없음'}${ph}`;
}
