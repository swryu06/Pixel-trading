// 👔 v228.x 회의 매수 늘리기 3가지 (대표님: "회의 루트 매수는 맨날 작전만 세우고 관망만 하고 매수는 전혀 없어 · 신중한 건 좋지만 아예 안 사면 비용만 나가고 재미도 없어" → 1·2·3 고름)
//  ① 📝 다인 약한 관망 → ×0.5 (⚙ dainSoft 'live' 기본 · 'off' 예전 그대로)
//     다인 계획이 관망인데 이유가 짧은 흐름뿐(WEAK: 1분 매도 우세 · 체결 약간 약함 · 거래량 조금 부족 · 확신/기대 조금 모자람 · 위험 근거 없음)이면
//     관망 대신 리스크 위원회 → 승우에게 넘김 → 승우가 사면(매수·작게 사기) 크기 ×0.5 (키우기 없음 · 다른 관문 그대로)
//     STRONG 이유(손절이 멂·손실 한도 · 하락 추세·지지선 아래 · 호가 넓음·얇음 · 공지·유의·BTC 급락 · 목표<비용(매도벽이 목표 바닥 아래) · 꼭대기 추격·저항 ·
//       보유·한도 · 다인 감사 보류 · 뉴스 거부권 · 확신 45% 아래 · 코드 리스크 팀 반대 · 모르는 위험 칸)가 하나라도 있으면 관망 그대로
//     꼬리표 pos.ai.dw5 = 1 · dw5k = 주문 직전 곱한 값 (👔·📝 다른 줄이기와 겹치면 작은 크기 하나만 · 🛎 회의 매수 바닥(ai.mf)이면 그쪽 ×0.3 만)
//     ↩ 자동 쉼: 이 꼬리표 거래 최근 10건(5건↑) 수익률 합 < 0 → 3일 쉼 (관망 그대로 · 기록만) → 다시 실전 (그 뒤 거래만 셈)
//  ② 🎯 작전 현실화 (⚙ waitReal 'live' 기본 · 'off' 예전 그대로)
//     '넘으면 사' 돌파 작전(⏳ 엔진 대기 작전 · kind 'breakout')의 가격이 그 코인의 보통 30분 움직임(회의 때 받은 5분봉 · 30분 칸 (고가−저가)÷시가 의 중앙값 · 없으면 0.5%)보다 멀면
//     → 한 가지 규칙만 (지금 값 = 회의 값과 엔진이 아는 최근 값 중 높은 쪽 · 당긴 가격이 지금 값 아래로 가 바로 사는 일 없음): 가격을 지금 값 + 0.8 × 30분 움직임 (호가 단위 올림 · 늘 지금 값 위 · 최소 +0.1%) 으로 당김 (원래보다 높이진 않음 · 눌림 작전으로 바꾸지 않음)
//     → 손절·목표는 원래 계획과 같은 % 로 옮김 (원래 손절 규칙) · (목표 % − 왕복 비용) ÷ 손절 % < 1.2 면 당기지 않음 (원래 작전 그대로)
//     → 꼬리표 작전 w.wr = { e0 원래 가격, mv 30분 움직임 } · 산 거래 pos.ai.wr = 1 · wr0 · wr1 · 기록 meet3Log (원래·당긴 가격 · 결과는 ⏳ 작전 기록 waitLog 로)
//     👻 원래 작전 그림자: 산 거래의 보유 중 최고(maxPct)가 원래 가격까지 갔으면 원래 작전도 샀다고 보고 같은 팔 값으로 수익률을 셈 (안 갔으면 0 · 대략)
//     ↩ 자동 되돌림: 당긴 작전으로 산 최근 15건(5건↑) 수익률 합 < 0 → 3일 원래 규칙 → 다시 실전 (그 뒤 거래만 셈)
//  ③ 🎯→👔 유진 신호 코인 회의 자리 (⚙ yjSeat 'live' 기본 · 'off' 예전 그대로)
//     10분 안 🎯 유진 기술 신호(검사 통과 · 실전 신호)가 있었거나 🔥 집중 중인 후보 코인이 회의 AI 자리 밖이면 가장 약한 자리(코드 점수 · 🎯 부른 코인·유진 코인 빼고) 1~2개와 바꿈
//     자리 수 그대로 (AI 비용 안 늘림) · 기존 자리 규칙 그대로 (기준에 닿을 수 있는 후보만 · 스테이블 · 호가 0.5% 넘음 · 얇은·신규 코인 빼고)
//     자리 출신 꼬리표 'y' (💪 sgBook o 'y' → 🔬 AI 자리 쪼개 보기 '자리 출신 🎯 유진 신호' 칸)
//  카드: 기록 탭 '👔 회의 매수 늘리기 3가지' (오늘 수 · 결과 · 켜짐/쉼) · 서버 → 폰 stSlice m3 (작게)
//  🛎 회의 매수 바닥(meetfloor.js)과 겹치면: 크기는 작은 쪽 하나만 (안 곱함)
//  가벼운 모듈 (store 만) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈
import { load, save } from './store.js';
import { sqUncap } from './seatq.js'; // 🪑 v228.x 보통 자리 바꾸기 실전이면 유진 신호 자리 1~2개 한도 없앰 (보통 자리 1개는 남김)
import { dgFirst } from './dangol.js'; // 🎯 v228.x 유진 단골 10 (신호 난 단골 코인을 회의 자리 후보 앞으로)

export const M3 = Object.freeze({
  st: 'meet3St', log: 'meet3Log', keep: 300, tickMs: 5 * 60e3, offDays: 3,
  k1: 0.5, n1: 10, min1: 5, conf1: 45, minKRW: 6000,
  mvK: 0.8, mvFb: 0.5, minUp: 0.1, rr: 1.2, n2: 15, min2: 5, mvBars: 6, mvMin: 6,
  yjMax: 2, yjWin: 10 * 60e3, hotMs: 20 * 60e3, spMax: 0.5, days: 7,
});
const DAY = 86400e3;
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const r3 = v => Math.round(v * 1000) / 1000;
const won = v => Math.round(+v || 0).toLocaleString();
const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`;
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rtOf = cfg => { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; };
export const dsMode = cfg => (cfg?.dainSoft === 'off' ? 'off' : 'live');
export const wrMode = cfg => (cfg?.waitReal === 'off' ? 'off' : 'live');
export const yjMode = cfg => (cfg?.yjSeat === 'off' ? 'off' : 'live');

// ── 상태 { a: { rest?, from }, b: { rest?, from }, d: { [KST 날짜]: { a, b, c } } } ─────
let ST = null;
export function m3State() {
  if (ST) return ST;
  try { const s = load(M3.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  for (const k of ['a', 'b', 'd']) if (!ST[k] || typeof ST[k] !== 'object' || Array.isArray(ST[k])) ST[k] = {};
  return ST;
}
const stSave = () => { try { if (!ST) return; const ks = Object.keys(ST.d).sort(); for (const k of ks.slice(0, -8)) delete ST.d[k]; save(M3.st, ST); } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _m3Reset = () => { ST = null; };
const restOn = (x, now) => !!x?.rest && fin(+x.rest.until) && now < +x.rest.until;
// 지금 실제로 하나: 'live' · 'rest'(3일 쉼) · 'off'
export const dsPhase = (cfg, now = Date.now()) => (dsMode(cfg) === 'off' ? 'off' : restOn(m3State().a, now) ? 'rest' : 'live');
export const wrPhase = (cfg, now = Date.now()) => (wrMode(cfg) === 'off' ? 'off' : restOn(m3State().b, now) ? 'rest' : 'live');
export const yjPhase = cfg => yjMode(cfg);
export function m3Count(k, now = Date.now(), n = 1) {
  const st = m3State(), d = (st.d[kd(now)] ||= {}); d[k] = (+d[k] || 0) + n; stSave();
}
export const m3Today = (k, now = Date.now()) => +m3State().d?.[kd(now)]?.[k] || 0;
export const m3Log = () => { try { const a = load(M3.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const logAdd = row => { try { save(M3.log, [...m3Log(), row].slice(-M3.keep)); } catch { /* 기록만 */ } };

// ══ ① 📝 다인 약한 관망 ═════════════════════════════════════════════════
// 위험 칸 (agents RISKS) → 약함/강함 · 모르는 칸은 강함 (안전 쪽)
export const DS_WEAK_CODE = Object.freeze({ sell_pressure: '1분 매도 우세', no_volume: '거래량 조금 부족' });
export const DS_STRONG_CODE = Object.freeze({ notice: '공지·유의', btc_drop: 'BTC 급락', thin_book: '호가 얇음', downtrend: '하락 추세', chasing_top: '꼭대기 추격', resistance: '바로 위 저항·매도벽', data_conflict: '데이터 충돌', market_weak: '시장 전체 약세' });
// 글 (다인 요약·논지·위험 근거·경고) 에서 찾는 말
export const DS_STRONG_TXT = Object.freeze([
  [/손절.{0,10}(멀|넓|깊)|손실 ?한도/, '손절이 멂·손실 한도'],
  [/하락 ?추세|하락세|내림세|역배열/, '하락 추세'],
  [/지지.{0,8}(아래|이탈|깨|붕괴|무너)/, '지지선 아래'],
  [/스프레드|호가 ?(차이|얇|공백)|밀림 ?큼|슬리피지/, '호가 넓음'],
  [/유의|공지|상장 ?폐지|상폐|해킹|입출금|거래 ?지원 ?종료|소송/, '공지·위험'],
  [/목표.{0,12}(비용|수수료)|(비용|수수료).{0,12}목표|손익 ?비율|기대.{0,6}(마이너스|음수|0 ?이하)/, '목표 < 비용'],
  [/이미 보유|보유 ?(중|한도)|하루 ?한도|한도 ?(초과|넘|다 ?씀)/, '보유·한도'],
  [/(BTC|비트코인|비트).{0,6}(급락|폭락)/, 'BTC 급락'],
  [/꼭대기|추격|과열|급등 ?(뒤|후)/, '꼭대기 추격'],
  [/저항|매도 ?벽/, '바로 위 저항·매도벽'], // 🔧 검토: 위험 칸 없이 글로만 말한 저항·매도벽도 강함
  [/급락|폭락|투매|패닉/, '급락 중'], // 🔧 검토: BTC 아닌 그 코인 급락도 강함
  [/고점|과매수|매물대|손익비|R ?: ?R|변동성.{0,6}(큼|커|크|높)|거래 ?정지|이탈/, '고점·매물대·변동성·이탈'], // 🔧 v228.x 검토 2: 고점·과매수·매물대·손익비·큰 변동성·거래 정지·이탈도 강함 (안전 쪽)
]);
export const DS_WEAK_TXT = Object.freeze([
  [/1분.{0,6}매도 ?(우세|쏠림|많)|매도 ?우세|체결.{0,8}(약|매도 ?쪽|매도로)/, '1분 매도 우세'],
  [/거래(량|대금).{0,8}(부족|적|약|모자)/, '거래량 조금 부족'],
  [/확신.{0,8}(모자|부족|낮|약)/, '확신 조금 모자람'],
  [/기대.{0,8}(모자|부족|약)/, '기대 조금 모자람'],
]);
const uniq = a => [...new Set(a)];
// 다인 관망 이유 나누기 (순수) → { weak: [], strong: [] } | null (관망이 아님)
export function dsClass(z, dp) {
  if (!z || !dp?.ok || z.verdict === 'BUY' || z.verdict === 'AVOID' || dp.d?.decision === 'BUY') return null;
  const weak = [], strong = [];
  if (z.wait || dp.d?.decision === 'WAIT') strong.push('더 낮은 값 기다림 (작전)');
  if (dp.d?.hold) strong.push('목표 < 비용 (매도벽이 목표 바닥 아래)');
  const codes = uniq((Array.isArray(z.risk_codes) ? z.risk_codes : []).filter(c => typeof c === 'string' && c));
  for (const c of codes) { if (DS_WEAK_CODE[c]) weak.push(DS_WEAK_CODE[c]); else strong.push(DS_STRONG_CODE[c] || `위험 ${c}`); }
  const txt = [z.summary, z.thesis, z.risk_evidence, ...(Array.isArray(dp.d?.warn) ? dp.d.warn : [])].filter(x => typeof x === 'string').join(' \n ').slice(0, 3000);
  for (const [re, ko] of DS_STRONG_TXT) if (re.test(txt)) strong.push(ko);
  for (const [re, ko] of DS_WEAK_TXT) if (re.test(txt)) weak.push(ko);
  const cf = dp.d?.conf;
  if (fin(cf) && cf < M3.conf1) strong.push(`확신 ${Math.round(cf)}% (너무 낮음)`);
  if (!weak.length && !strong.length) weak.push(dp.mx || fin(cf) ? '확신 조금 모자람 (위험 칸 없음)' : '위험 근거 없음');
  return { weak: uniq(weak), strong: uniq(strong) };
}
// 회의 자리 (agents · 다인 계획 뒤) → { k, warn, why } | null · o: { z, dp, pick, cfg, io, hv, held, rmSoon, risk(plan) → 막는 이유 글 | '' , now }
export function dsTry(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), nm = o.pick?.name || o.pick?.market || '';
  const ph = dsPhase(cfg, now); if (ph === 'off') return null;
  const c = dsClass(o.z, o.dp); if (!c || !c.weak.length) return null;
  const say = t => { try { o.io?.say?.('INSP', t); } catch { /* 말만 */ } };
  if (c.strong.length) return null; // 강한 이유 → 관망 그대로 (예전 그대로 · 말 없음)
  if (o.hv) return null; // 뉴스 거부권
  if (o.held) return null; // 다인 감사 보류
  if (o.rmSoon) return null; // 곧 다시 회의 (그때 봄)
  let rk = ''; try { rk = typeof o.risk === 'function' ? String(o.risk(o.dp?.plan) || '') : ''; } catch { rk = '리스크 팀 검토를 못 함'; }
  if (rk) { say(`📝 ${nm}: 다인 관망 이유는 약하지만 (${c.weak.join(' · ')}) 리스크 팀이 막아 관망 그대로 (${rk.slice(0, 60)})`); return null; }
  if (ph === 'rest') { say(`📝👻 ${nm}: 다인 관망 이유가 약해요 (${c.weak.join(' · ')}) · 최근 성적이 나빠 3일 쉼이라 관망 그대로 (기록만)`); return null; }
  m3Count('a', now);
  logAdd({ k: 'a', at: now, m: String(o.pick?.market || ''), w: c.weak.join('·').slice(0, 60) });
  const why = c.weak.join(' · ');
  say(`📝 ${nm}: 다인 관망 이유가 약해 (${why}) ×${M3.k1}로 삽니다 (리스크 위원회·승우 결재·관문은 그대로)`);
  return { k: M3.k1, why, warn: `📝 다인 관망 이유가 약함 (${why}) → 리스크 위원회·승우가 정함 (사면 ×${M3.k1})` };
}
// 꼬리표 (agents 마지막 return · 승우가 샀을 때만) · prev: 👔 am · 📝 ad 꼬리표 ({ am, amK, ad, adK, ai }) · out: 회의 결과
//  다른 줄이기(×k < 1)가 이미 있으면 주문 직전 곱하는 값 = min(1, 0.5 ÷ k) → 합친 크기 = 작은 쪽 하나 (안 곱함)
export function dsTag(z, a, bh, prev = {}, out = {}) {
  if (!z?.dw5 || !a || a.decision !== 'BUY' || bh) return {};
  const ks = [prev?.ad && +prev.adK, prev?.am && +prev.amK].filter(v => fin(v) && v > 0 && v < 1), other = ks.length ? Math.min(...ks) : 1;
  const k = other < 1 ? Math.min(1, M3.k1 / other) : M3.k1;
  return { dw5: 1, ai: { ...((prev && prev.ai) || out?.ai || {}), dw5: 1, dw5k: r3(k) } };
}
// 주문 직전 크기 (결재 카드 pd) · 키운 배수는 빼고 줄이기만 · 🛎 바닥(ai.mf)·맛보기·더 사기·나눠 사기·직접 주문은 그대로
// 한 번 손실 한도: 줄인 금액으로 다시 셈 · 원래 값보다 크게는 안 함
const lossCap = (pd, krw, cfg) => { const v = Math.round(krw * ((+pd.stopPct || 0) + rtOf(cfg)) / 100), o = +pd.maxLossKRW; return fin(o) && o > 0 ? Math.min(o, v) : v; };
export function dsShrink(pd, cfg = {}) {
  if (!pd || !pd.ai?.dw5 || pd.dsDone) return null;
  pd.dsDone = 1;
  if (pd.ai.mf || pd.probe || pd.topUp || cfg.mode === 'hand') return null;
  const k = fin(+pd.ai.dw5k) && +pd.ai.dw5k > 0 ? Math.min(1, +pd.ai.dw5k) : M3.k1;
  // 🔧 검토: 🐘 나눠 사기(pd.dca)도 전체(S)를 ×0.5 · 나눈 몫이 최소 주문 아래면 한 번에 (예전엔 건너뛰어 ×1 로 삼)
  if (pd.dca && +pd.dca.S > 0) {
    const S = +pd.dca.S, S1 = Math.floor(S * k), f = S1 / S;
    if (!(S1 > 0) || S1 >= S) return { krw: S, tot: S, k: 1 };
    const k1 = Math.floor(+pd.dca.k1 * f), k2 = Math.floor(+pd.dca.k2 * f);
    if (k1 >= 5000 && k2 >= 5000) { pd.dca = { ...pd.dca, S: S1, k1, k2 }; pd.krw = k1; } else { delete pd.dca; pd.krw = Math.max(S1, Math.min(S, M3.minKRW)); }
    const krw0 = pd.dca ? S1 : pd.krw;
    pd.maxLossKRW = lossCap(pd, krw0, cfg);
    return { krw: krw0, tot: S, k: r2(krw0 / S) };
  }
  const tot = (+pd.krw || 0) + (+pd.split?.rest || 0);
  // 🔧 검토: ⏳⏳ 작전 겹침 ×1.5(ai.dwk)가 먼저 키웠어도 빼고 셈 (겹쳐 ×0.75 가 되지 않게)
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1) * (+pd.ai?.dwk > 1 ? +pd.ai.dwk : 1);
  if (!(tot > 0)) return null;
  let krw = Math.floor(tot * k / u0);
  if (krw < M3.minKRW) krw = Math.min(tot, M3.minKRW); // 혼자 팔 수 있는 최소 (평소 크기보다 크게는 안 함)
  if (!(krw > 0) || krw >= tot) return { krw: tot, tot, k: 1 };
  if (pd.split?.rest > 0) { const f = krw / tot, first = Math.floor(pd.krw * f); pd.split.rest = Math.floor(krw - first); pd.krw = first; } else pd.krw = krw;
  pd.maxLossKRW = lossCap(pd, krw, cfg);
  try { const q = Array.isArray(pd.humanQA) ? pd.humanQA[0] : null; if (q && typeof q.q === 'string') q.q += ` · 📝 다인 약한 관망 ×${r2(krw / tot)} (${won(krw)}원)`; } catch { /* 글만 */ }
  return { krw, tot, k: r2(krw / tot) };
}

// ══ ② 🎯 작전 현실화 ═════════════════════════════════════════════════
// 보통 30분 움직임 % (순수): 5분봉 6개씩 (끝에서부터 · 안 겹침) (고가−저가)÷시가 의 중앙값 · 칸이 6개 안 되면 null
export function mv30Of(c5) {
  const b = (Array.isArray(c5) ? c5 : []).filter(k => k && fin(+k.high) && fin(+k.low) && fin(+k.open) && +k.open > 0 && +k.high >= +k.low);
  const xs = [];
  for (let e = b.length; e - M3.mvBars >= 0; e -= M3.mvBars) {
    const w = b.slice(e - M3.mvBars, e), hi = Math.max(...w.map(k => +k.high)), lo = Math.min(...w.map(k => +k.low));
    xs.push((hi - lo) / +w[0].open * 100);
  }
  if (xs.length < M3.mvMin) return null;
  xs.sort((a, c) => a - c);
  const m = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
  return fin(m) && m > 0 ? r3(m) : null;
}
// 빗썸 호가 단위 (acemore amTickSz 와 같은 표)
export const tickOf = p => { p = +p || 0; return p >= 1e6 ? 1000 : p >= 5e5 ? 500 : p >= 1e5 ? 100 : p >= 5e4 ? 50 : p >= 1e4 ? 10 : p >= 5e3 ? 5 : p >= 100 ? 1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001; };
export const tickUp = x => { const t = tickOf(x); return +(Math.ceil(x / t - 1e-9) * t).toPrecision(12); };
// 계획 손절·목표 % (작전 가격 기준) · 없으면 waitPP 칸 pp [손절, 목표]
const planPct = (w, e) => {
  const s = +w?.plan?.stop_price, g = +w?.plan?.target_price;
  if (s > 0 && g > 0 && s < e && g > e) return [(1 - s / e) * 100, (g / e - 1) * 100];
  return Array.isArray(w?.pp) && fin(+w.pp[0]) && fin(+w.pp[1]) && +w.pp[0] > 0 ? [+w.pp[0], +w.pp[1]] : null;
};
// 작전 하나 (순수) → null (안 고침) · { drop: 'rr', rr } · { e0, e1, mv, src, up0, up1, k, rr }
//  cur: 엔진이 아는 지금 값 (있으면) · 🔧 검토: 회의 사이 값이 올랐으면 그 값 기준 (당긴 가격이 지금 값 아래 → 바로 사는 추격 막음)
export function wrAdjust(w, { rt = 0.18, cur = 0 } = {}) {
  if (!w || w.kind !== 'breakout' || w.sh || w.approved || w.wr || w.dw) return null;
  const ref0 = +w.ref, e0 = +w.entry; if (!(ref0 > 0 && e0 > ref0)) return null;
  const ref = fin(+cur) && +cur > ref0 ? +cur : ref0; if (!(e0 > ref)) return null;
  const bar = fin(+w.mv30) && +w.mv30 > 0, mv = bar ? +w.mv30 : M3.mvFb, dist = (e0 / ref - 1) * 100, up0 = (e0 / ref0 - 1) * 100;
  if (!(dist > mv + 1e-9)) return null;
  let e1 = tickUp(ref * (1 + Math.max(M3.minUp, M3.mvK * mv) / 100));
  if (!(e1 > ref)) e1 = tickUp(ref + tickOf(ref));
  if (!(e1 < e0)) return null;
  const pp = planPct(w, e0), rr = pp ? (pp[1] - rt) / pp[0] : null;
  if (pp && !(rr >= M3.rr - 1e-9)) return { drop: 'rr', rr: r2(rr) };
  return { e0, e1, mv: r3(mv), src: bar ? 'bar' : 'fb', up0: r2(up0), up1: r2((e1 / ref0 - 1) * 100), k: e1 / e0, ...(rr != null ? { rr: r2(rr) } : {}) };
}
// 작전에 적용 (w 를 바꿈): 가격·+% · 손절·목표 같은 %
export function wrApply(w, a) {
  if (!w || !a || !(a.e1 > 0)) return w;
  w.wr = { e0: a.e0, mv: a.mv }; w.entry = a.e1; w.upPct = a.up1;
  if (w.plan && +w.plan.stop_price > 0 && +w.plan.target_price > 0) w.plan = { ...w.plan, stop_price: +(w.plan.stop_price * a.k).toPrecision(8), target_price: +(w.plan.target_price * a.k).toPrecision(8) };
  return w;
}
// 대기 목록 줄 꼬리 (화면 · 서버 값도 같은 셈)
export function wrTag(w) {
  const x = w?.wr; if (!x || typeof x !== 'object') return '';
  const e0 = +x.e0, e1 = +w.entry; if (!(e0 > 0 && e1 > 0 && e1 < e0)) return '';
  return `🎯 조정: ${e0.toLocaleString()} → ${e1.toLocaleString()} (30분 움직임 안)`;
}
// 엔진 addWaits 앞 (새 작전들) → 고친 작전 [{ w, a }] · 말은 부른 쪽이
export function wrMark(ws, cfg = {}, now = Date.now(), pxOf = () => 0) {
  const out = [], drop = [];
  if (wrPhase(cfg, now) !== 'live') return { out, drop };
  for (const w of ws || []) {
    if (!w || typeof w !== 'object') continue;
    let a = null; try { a = wrAdjust(w, { rt: rtOf(cfg), cur: +pxOf(w.market) || 0 }); } catch { a = null; }
    if (!a) continue;
    if (a.drop) { drop.push({ w, rr: a.rr }); continue; }
    wrApply(w, a); out.push({ w, a });
  }
  return { out, drop };
}
// 이 결재 카드가 지금 사는 당긴 작전 것인가 (dupwait dwFor 와 같은 규칙)
export const wrFor = (cur, pd, pd0 = null) => !!(cur?.wr || cur?.dw5) && !!pd && pd !== pd0 && pd.market === cur.market && !pd.wrDone && pd.status !== 'done';
export function wrTagPd(cur, pd) {
  if (!pd || pd.wrDone) return false;
  pd.wrDone = 1;
  if (cur?.wr) pd.ai = { ...(pd.ai || {}), wr: 1, wr0: +cur.wr.e0, wr1: +cur.entry };
  // 🔧 v228.x 검토 2: 📝 ×0.5 회의가 ⏱ 회의 중 오름 대기(작전)로 바뀌어 산 것도 ×0.5 (예전엔 꼬리표가 빠져 ×1 로 삼) · 대기 매수엔 👔·📝 줄이기가 안 따라오니 늘 ×0.5
  if (cur?.dw5) pd.ai = { ...(pd.ai || {}), dw5: 1, dw5k: M3.k1 };
  return true;
}

// ══ ③ 🎯→👔 유진 신호 코인 회의 자리 ═════════════════════════════════════
// market.js STABLE 과 같은 목록 (가벼운 모듈이라 복사 · 테스트가 같은지 봄)
export const M3_STABLE = Object.freeze(['USDT', 'USDC', 'USDS', 'USDE', 'USD1', 'USDP', 'DAI', 'TUSD', 'FDUSD', 'PYUSD', 'BUSD', 'RLUSD', 'USDD', 'GUSD', 'EURC']);
const isStable = m => M3_STABLE.includes(String(m).replace(/^KRW-/, ''));
// 엔진 → 'sig' (10분 안 유진 신호) · 'hot' (🔥 집중 중) · '' (acedain adSig · tkhot hfOn 과 같은 셈)
export function yjHotOf(eng, m, now = Date.now()) {
  const R = eng?.__tk; if (!R || !m) return '';
  const lo = now - M3.yjWin;
  if ((R.sims || []).some(s => s && s.m === m && +s.a >= lo && +s.a <= now + 60e3 && !s.o && !(+s.k > 0))) return 'sig';
  if ((R.live || []).some(s => s && s.m === m && +s.at >= lo && +s.at <= now + 60e3)) return 'sig';
  if ((R.hf?.c || []).some(c => c && c.m === m && now - c.at < M3.hotMs && now >= c.at)) return 'hot';
  return '';
}
// 자리 바꾸기 (순수) · o: { cfg, all(후보 pick), sub(AI 자리 pick), rows(회의 전 점검 줄 { p, code, best0 }), min(가장 낮은 기준), hot(m) → 'sig'|'hot'|'' }
//  → null | { sub, ins: [{ p, out(빠진 pick), k, say }] }
export function yjSeats(o = {}) {
  if (yjMode(o.cfg) === 'off' || typeof o.hot !== 'function') return null;
  const all = Array.isArray(o.all) ? o.all : [], sub = Array.isArray(o.sub) ? [...o.sub] : [];
  if (!sub.length || sub.length >= all.length) return null;
  const rows = Array.isArray(o.rows) ? o.rows : null, rowOf = p => (rows ? rows.find(r => r.p === p) : null);
  const reach = p => { if (!rows) return true; const r = rowOf(p), b = r ? (r.b0o ?? r.best0 ?? r.best) : null; return fin(b) && fin(+o.min) && b >= +o.min - 1e-9; };
  const okSeat = p => p && /^KRW-/.test(String(p.market || '')) && !isStable(p.market) && !p.thin && !p.listing && !(fin(+p.book?.spreadPct) && +p.book.spreadPct > M3.spMax);
  const hotK = p => { try { return String(o.hot(p.market) || ''); } catch { return ''; } };
  const un = sqUncap(o.cfg), O = un && o.M?.o && typeof o.M.o === 'object' ? o.M.o : null; // 🪑 한도 없음 (🎯 가 증명된 출처일 때만)
  const skip = p => { if (!un || typeof o.skip !== 'function') return false; try { return !!o.skip(p.market); } catch { return true; } }; // 🔧 검토: 한도 없을 땐 보유·쉬는 코인 거름
  const cand = all.filter(p => !sub.includes(p) && okSeat(p) && reach(p) && !skip(p)).map(p => ({ p, k: hotK(p) })).filter(x => x.k)
    .sort((a, b) => (a.k === 'sig' ? 0 : 1) - (b.k === 'sig' ? 0 : 1) || (dgFirst(o.cfg, b.p.market, o.now) - dgFirst(o.cfg, a.p.market, o.now)) /* 🎯 v228.x 유진 단골 먼저 (자리 수·한도 그대로) */ || ((rowOf(b.p)?.code ?? 0) - (rowOf(a.p)?.code ?? 0)));
  if (!cand.length) return null;
  const sc = p => { const r = rowOf(p); return r && fin(r.code) ? r.code : -sub.indexOf(p) / 100; }; // 점검 줄이 없으면 뒤 자리가 약함
  const weak = sub.filter(p => !p.focus && !hotK(p)).sort((a, b) => sc(a) - sc(b));
  const max = un ? Infinity : M3.yjMax, ord = p => !p.focus && !p.sgInj && !hotK(p) && (!O || (O[p.market] || 'n') === 'n'); // 🪑 보통('n') 자리 1개는 대조군으로 남김
  const ins = [];
  for (const c of cand) {
    if (ins.length >= max || !weak.length) break;
    if (un) { const k = weak.findIndex(p => !ord(p) || sub.filter(ord).length > 1); if (k < 0) break; if (k > 0) weak.unshift(weak.splice(k, 1)[0]); }
    const out = weak.shift(), i = sub.indexOf(out); if (i < 0) continue;
    sub[i] = c.p;
    ins.push({ p: c.p, out, k: c.k, say: `🎯→👔 유진 신호 코인 ${c.p.name || c.p.market} 회의 자리에 (${c.k === 'sig' ? '10분 안 유진 신호' : '🔥 집중 코인'} · ${out.name || out.market} 자리와 바꿈 · AI 자리 수 그대로)` });
  }
  return ins.length ? { sub, ins } : null;
}
// 💪 sgM (AI 자리 기록) 고치기: 지금 쓰는 순서에서 빠진 코인 자리에 넣고 출신 'y'
export function yjTag(M, ins, now = Date.now()) {
  if (!Array.isArray(ins) || !ins.length) return;
  if (M && Array.isArray(M.old) && Array.isArray(M.alt)) {
    const L = M.live ? M.alt : M.old;
    for (const x of ins) { const i = L.indexOf(x.out?.market); if (i >= 0) L[i] = x.p.market; else if (!L.includes(x.p.market)) L.push(x.p.market); }
    M.o = { ...(M.o && typeof M.o === 'object' ? M.o : {}), ...Object.fromEntries(ins.map(x => [x.p.market, 'y'])) };
  }
  try { m3Count('c', now, ins.length); for (const x of ins) logAdd({ k: 'c', at: now, m: x.p.market, o: x.out?.market || '', s: x.k }); } catch { /* 셈만 */ }
}

// ══ 자동 쉼 · 결과 (순수에 가깝게: trades 를 받음) ═════════════════════════
const tAt = t => Date.parse(t.at || t.opened) || 0;
// 🛎 바닥 매수(ai.mf)는 바닥 쪽 성적 → 여기 성적·쉼엔 안 셈 (크기도 바닥 ×0.3 하나만)
const closed = (trades, key, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.[key] && !t.ai?.mf && t.mode !== 'hand' && fin(+t.pct) && (!mode || (t.mode || 'dry') === mode)).sort((a, b) => tAt(a) - tAt(b));
const tmOf = cfg => (cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null);
// 👻 원래 작전이었다면 (대략): 보유 중 최고가 원래 가격까지 갔으면 같은 팔 값 · 아니면 안 삼(0)
export function wrShadow(t) {
  const e0 = +t?.ai?.wr0, e1 = +t?.ai?.wr1, p = +t?.pct; if (!(e0 > 0 && e1 > 0 && fin(p))) return null;
  const reach = (e0 / e1 - 1) * 100, hit = fin(+t.maxPct) && +t.maxPct >= reach - 1e-9;
  return { hit, pct: hit ? r3(((1 + p / 100) * e1 / e0 - 1) * 100) : 0 };
}
export function m3Step(cfg = {}, trades = [], now = Date.now()) {
  const st = m3State(), says = [], tm = tmOf(cfg);
  let ch = false;
  const one = (key, tag, ko, n, minN, on) => {
    const x = st[key];
    if (!on) return;
    if (x.rest && !restOn(x, now)) { x.from = +x.rest.until; delete x.rest; ch = true; says.push(`${ko}: ${M3.offDays}일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)`); return; }
    if (restOn(x, now)) return;
    const xs = closed(trades, tag, tm).filter(t => tAt(t) >= (+x.from || 0)).slice(-n), s = xs.reduce((a, t) => a + +t.pct, 0);
    if (xs.length >= minN && s < 0) { x.rest = { until: now + M3.offDays * DAY, at: now, n: xs.length, s: r2(s) }; ch = true; says.push(`↩ ${ko}: 최근 ${xs.length}건 수익률 합 ${sg(s)}% → ${M3.offDays}일 쉼 (${key === 'a' ? '관망 그대로' : '원래 작전 규칙'} · ${md(now + M3.offDays * DAY)} 뒤 다시)`); }
  };
  one('a', 'dw5', '📝 다인 약한 관망 ×0.5', M3.n1, M3.min1, dsMode(cfg) !== 'off');
  one('b', 'wr', '🎯 작전 현실화', M3.n2, M3.min2, wrMode(cfg) !== 'off');
  if (ch) stSave();
  return says;
}
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
export function m3Tick(eng, now = Date.now()) {
  if (!eng) return [];
  if (now - (eng.m3At || 0) < M3.tickMs && now >= (eng.m3At || 0)) return [];
  eng.m3At = now;
  let says = []; try { says = m3Step(eng.cfg || {}, jTrades(), now); } catch { says = []; }
  for (const t of says) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } }
  return says;
}

// ── 엔진에 붙이기 (simpass installSp 자리 · engine.js 안 바꿈 · 어떤 오류도 매매로 안 던짐) ─────
export function m3Install(Engine) {
  const P = Engine?.prototype; if (!P || P.m3Inst) return;
  P.m3Inst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // ③ 회의 자료에 '유진 신호 코인인가' (agents 가 AI 자리 고를 때)
  wrap('meetCtx', function (o, a) {
    const ctx = o.apply(this, a);
    try { if (ctx && typeof ctx === 'object') { const eng = this; ctx.yjHot = m => yjHotOf(eng, m, Date.now()); } } catch { /* 예전 그대로 */ }
    return ctx;
  });
  // ② 작전을 세우기 전: 먼 돌파 가격 당김 (엔진이 당긴 가격으로 말하고 지켜봄)
  wrap('addWaits', function (o, a) {
    let mk = { out: [], drop: [] };
    try { const P0 = this.prices || {}; mk = wrMark(Array.isArray(a[0]) ? a[0] : [], this.cfg || {}, Date.now(), m => (+P0[m] > 0 ? +P0[m] : 0)); } catch { mk = { out: [], drop: [] }; }
    const r = o.apply(this, a);
    try {
      const now = Date.now(), live = this.st?.waits || [];
      for (const { w, a: x } of mk.out) {
        if (!live.includes(w)) continue;
        m3Count('b', now);
        logAdd({ k: 'b', at: now, m: w.market, id: w.wl || null, e0: x.e0, e1: x.e1, mv: x.mv, src: x.src });
        this.ui?.say?.(w.by || 'INSP', `🎯 ${w.name || w.market} 작전 현실화: ${x.e0.toLocaleString()}원(+${x.up0}%)은 보통 30분 움직임(${x.mv}%${x.src === 'fb' ? ' · 기본값' : ''})보다 멀어 ${x.e1.toLocaleString()}원(+${x.up1}%)으로 당김 (손절·목표 같은 %)`);
      }
      for (const { w, rr } of mk.drop) this.ui?.say?.(w.by || 'INSP', `🎯 ${w.name || w.market}: 작전 가격이 30분 움직임보다 멀지만 손익 비율(비용 뺌) ${rr} < ${M3.rr} 라 원래 작전 그대로`);
    } catch { /* 말·기록만 */ }
    return r;
  });
  // ② 당긴 작전이 사면 꼬리표 (dupwait 와 같은 방법)
  wrap('waitHit', async function (o, a) {
    const w = a[0], cur = w?.wr || w?.dw5 ? w : null, pd0 = this.st?.pending || null;
    const prev = this.wrCur, prev0 = this.wrPd0; this.wrCur = cur; this.wrPd0 = pd0;
    try { return await o.apply(this, a); } finally {
      this.wrCur = prev ?? null; this.wrPd0 = prev0 ?? null;
      try { const pd = this.st?.pending; if (wrFor(cur, pd, pd0)) { wrTagPd(cur, pd); this.save?.(); } } catch { /* 꼬리표만 */ }
    }
  });
  // ①② 주문 직전: 다인 약한 관망 ×0.5 · 당긴 작전 꼬리표
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (wrFor(this.wrCur, pd, this.wrPd0)) wrTagPd(this.wrCur, pd); } catch { /* 꼬리표만 */ }
    try {
      const pd = this.st?.pending;
      if (pd?.ai?.dw5 && !pd.dsDone) { const r = dsShrink(pd, this.cfg || {}); if (r && r.k < 1) this.log?.(`📝 ${pd.name || pd.market}: 다인 약한 관망 ×${r.k} → ${won(r.tot)}원 → ${won(r.krw)}원`, 'GUARD'); }
    } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  });
  wrap('v175Tick', function (o, a) { const r = o.apply(this, a); try { m3Tick(this, Date.now()); } catch { /* 기록만 */ } return r; });
}

// ── 요약 (서버 → 폰 · 숫자만) ─────
// 🔧 검토: 서버 stSlice 가 자주 부름 → 큰 기록(sgBook·waitLog)은 30초 기억
const memo = (f, ms = 30e3) => { let at = 0, v = null; return () => { const t = Date.now(); if (!v || t - at > ms || t < at) { v = f(); at = t; } return v; }; };
const sgRows = memo(() => { try { const s = load('sgBook', null); return Array.isArray(s?.rows) ? s.rows : []; } catch { return []; } });
const wlRows = memo(() => { try { const a = load('waitLog', []); return Array.isArray(a) ? a : []; } catch { return []; } });
export function m3Sum(cfg = {}, now = Date.now(), o = {}) {
  const st = m3State(), trades = Array.isArray(o.trades) ? o.trades : jTrades(), tm = tmOf(cfg), d = st.d?.[kd(now)] || {};
  const A = closed(trades, 'dw5', tm).filter(t => tAt(t) >= (+st.a.from || 0)).slice(-M3.n1);
  const B = closed(trades, 'wr', tm).filter(t => tAt(t) >= (+st.b.from || 0)).slice(-M3.n2), SH = B.map(wrShadow).filter(Boolean);
  const L = Array.isArray(o.log) ? o.log : m3Log(), WL = Array.isArray(o.waitLog) ? o.waitLog : wlRows(), ids = new Set(L.filter(r => r?.k === 'b' && r.id && now - r.at <= M3.days * DAY).map(r => r.id));
  const ends = WL.filter(e => e && ids.has(e.id) && e.out), x = ends.filter(e => ['exp', 'tmo'].includes(e.out)).length, f = ends.filter(e => ['fill', 'buy'].includes(e.out)).length;
  const Y = (Array.isArray(o.sg) ? o.sg : sgRows()).filter(r => r && r.k === 'c' && r.o === 'y' && fin(r.g?.[1]) && fin(r.at) && now - r.at <= M3.days * DAY && r.at <= now + 60e3);
  const sum = xs => r2(xs.reduce((s, v) => s + v, 0));
  return {
    a: { ph: dsPhase(cfg, now), t: +d.a || 0, n: A.length, s: sum(A.map(t => +t.pct)), ...(restOn(st.a, now) ? { u: +st.a.rest.until } : {}) },
    b: { ph: wrPhase(cfg, now), t: +d.b || 0, n: B.length, s: sum(B.map(t => +t.pct)), sh: sum(SH.map(z => z.pct)), sn: SH.filter(z => z.hit).length, f, x, ...(restOn(st.b, now) ? { u: +st.b.rest.until } : {}) },
    c: { ph: yjPhase(cfg), t: +d.c || 0, n: Y.length, m: Y.length ? r3(Y.reduce((s, r) => s + +r.g[1], 0) / Y.length) : null, b: Y.filter(r => r.b).length },
  };
}
export function m3In(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : 0), nz = v => Math.max(0, Math.round(n(v))), ph = (v, ok) => (ok.includes(v) ? v : 'live');
  const a = x.a || {}, b = x.b || {}, c = x.c || {};
  return {
    a: { ph: ph(a.ph, ['live', 'rest', 'off']), t: nz(a.t), n: nz(a.n), s: n(a.s), ...(n(a.u) > 0 ? { u: n(a.u) } : {}) },
    b: { ph: ph(b.ph, ['live', 'rest', 'off']), t: nz(b.t), n: nz(b.n), s: n(b.s), sh: n(b.sh), sn: nz(b.sn), f: nz(b.f), x: nz(b.x), ...(n(b.u) > 0 ? { u: n(b.u) } : {}) },
    c: { ph: ph(c.ph, ['live', 'off']), t: nz(c.t), n: nz(c.n), m: c.m == null || !fin(+c.m) ? null : +c.m, b: nz(c.b) },
  };
}
const phKo = (ph, u) => (ph === 'off' ? '⚙ 끔' : ph === 'rest' ? `쉼${u ? ` ~${md(u)}` : ''}` : '실전');
// 카드 줄 3개 (순수)
export function m3Lines(x) {
  if (!x) return [];
  const { a, b, c } = x;
  return [
    `① 📝 다인 약한 관망 ×0.5: ${phKo(a.ph, a.u)} · 오늘 ${a.t}번 넘김 · 산 거래 최근 ${a.n}건 합 ${sg(a.s)}%`,
    `② 🎯 작전 현실화: ${phKo(b.ph, b.u)} · 오늘 ${b.t}번 당김 · 7일 가격 옴 ${b.f} · 안 옴 ${b.x} · 산 거래 최근 ${b.n}건 합 ${sg(b.s)}% vs 원래 작전이었다면 ${sg(b.sh)}% (${b.sn}건 삼)`,
    `③ 🎯→👔 유진 신호 자리: ${phKo(c.ph)} · 오늘 ${c.t}자리 · 7일 ${c.n}자리 60분 뒤 ${c.m == null ? '—' : `${sg(c.m)}%`}${c.n ? ` (산 것 ${c.b})` : ''}`,
  ];
}
export function m3Card(x, esc = escH) {
  const L = m3Lines(x);
  if (!L.length) return '<p class="empty">아직 셈이 없어요 (서버 값을 기다리는 중일 수 있어요)</p>';
  return L.map(t => `<p class="note">${esc(t)}</p>`).join('') + '<p class="note"><small>① 다인 관망 이유가 짧은 흐름뿐이면 ×0.5 로 승우에게 · ② 먼 돌파 작전을 30분 움직임 안으로 당김 (원래 작전은 그림자로 비교 · 대략) · ③ 10분 안 유진 신호·🔥 집중 코인에게 AI 자리 1~2개 · ①② 최근 거래 합이 손해면 3일 쉼</small></p>';
}
