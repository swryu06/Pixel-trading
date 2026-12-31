// 📝🛡 v226.9 성안 계획서 + 리스크 팀 숫자 고치기 (TradingAgents 의 트레이더 계획 → 리스크 팀 수정 → 매니저 결재 구조 · 코드 · AI 0원 추가)
//  1) 📝 성안(BLITZ) 계획서: 리스크 단계까지 온 후보마다 지금 실전 규칙 그대로의 숫자 (계획 = 실전이 할 일)
//     진입(⚡ 바로 = 시장가 · ⏳ 대기 작전 = 그 지정가) · 금액(승우 크기 전 · sizePlan 과 같은 식) · 손절 % · 목표 % · 시간 한도(분)
//     손절·목표는 sizePlan 과 같은 범위로 다시 맞춤 (실전 주문이 쓰는 값 그대로)
//  2) 🛡 리스크 팀(태오·서진·민호)은 찬반 말고 계획서 숫자를 고침: 손절 ±%p · 목표 ±%p · 크기 × · 진입 ±% · 시간 ±분 (칸마다 한 줄 이유)
//     코드 리스크 팀(⚙ codeCrew 기본)은 코드로 · AI 리스크 팀은 같은 호출의 답 양식에 plan_edit 칸을 더함 (approve·size_multiplier 는 그대로)
//     코드 한도 (rpBound): 손절 ±0.5%p · 목표 ±1%p · 크기 ×0.25~1 · 진입 ±0.5% · 시간은 20분~원래 시간 (늘리지 않음)
//       손절은 손실 한도(capOf · SCALP.stopMax)보다 넓히지 않음 (원래가 이미 넓으면 더 안 넓힘) · 목표는 sizePlan 범위
//       [max(손절×1.7, 왕복 비용×3), max(2.5, 손절×1.7)] 안 → 목표가 늘 왕복 비용(수수료 0.04·미끄러짐 0.05 → 0.18%)보다 위
//  3) 합치기 규칙 (rpMerge · 순서와 무관 · 같은 입력이면 같은 답): 칸마다 세 사람(있는 사람만) 값의 가운데값(median)
//     · 손절만: 민호(보수형)가 좁히자고(−) 하면 가운데값과 민호 값 중 더 좁은 쪽 (민호가 좁히기에선 이김)
//     · 합친 뒤 한 번 더 rpBound (목표 바닥은 최종 손절로 다시 셈)
//  4) ✅ 승우: 승우 매수 결재 = 최종 계획서 결재 (관망이면 안 씀) · 승우 노트·회의 카드에 원래 vs 사람별 고친 숫자
//  5) 그림자 먼저 (⚙ riskPlan 기본 'shadow'): 실제 주문은 예전 그대로. 산 보유가 끝나면(전량) 같은 1분봉으로
//     '원래 계획서' · '최종 계획서' · '사람별(그 사람 고침만)' 을 같은 규칙(backtest.simTrade = 실전 출구 순서 · 진입 지정가 5분)으로 다시 셈
//     결과 = (판 값 ÷ 산 값 − 1) − 왕복 비용 (크기 안 곱함: 크기는 승우 결재 크기로 이미 실제 주문에 들어감) → 차이 = 최종 − 원래 (같은 규칙끼리 짝 비교) · 실제 결과도 같이 적음
//     못 산 후보(관망)는 기록 안 함 (1분봉을 더 받아야 해서)
//  6) 증명 (rpProof · 엄격): 그림자 30줄↑ · 5일↑ · 평균 차이 > 0 · 하루 묶음 t ≥ 전체 기준(famcrit riskCrit) · 🧪 운 거르기(robust) 통과
//     ⚙ '자동'일 때만 실전 (최종 계획서의 손절·목표·진입 눌림·시간으로 주문 · 크기는 승우 크기 그대로) · 실전 최근 20번(14일) 합계 < 0 이면 그림자로 되돌림
//  어떤 오류도 매매로 안 던짐 · 저장 'rplanLog' { rows, pend }
import { refLive, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { SCALP } from './sim.js';
import { roundTripPct, sizePlan } from './risk.js';
import { statA, aggSum, verdict } from './robust.js';
import { riskCrit } from './famcrit.js';
import { simTrade, kstTo } from './backtest.js'; // 🔧 v226.9 검사: 실전 출구 규칙 (본전 보호 · 20분 점검 · 추적 · 시간) 그대로 다시 셈

export const RP = Object.freeze({
  key: 'rplanLog', keep: 300, pendMax: 40,
  stopD: 0.5, tgtD: 1, offD: 0.5, sizeMin: 0.25, sizeMax: 1, timeMin: SCALP.checkMin,
  fillMin: 5, fillThru: 0.03, // ⏳ 진입 눌림: 5분 안 저가가 지정가 −0.03% 밑 (🔬 부검 눌림 AUT.dipMin · dipThru 와 같음)
  minRows: 30, minDays: 5, tBase: 2, liveN: 20, liveMin: 5, liveDays: 14, proofMs: 10 * 60e3,
  gradeLagMs: 2 * 60e3, gradeMaxMs: 16 * 3600e3, everyMs: 60e3,
});
export const RP_MODES = ['auto', 'shadow', 'off'];
export const rpMode = cfg => (RP_MODES.includes(cfg?.riskPlan) ? cfg.riskPlan : 'shadow');
export const WHO = [['AGGR', '태오'], ['NEUT', '서진'], ['CONS', '민호']];
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const sg = (x, d = 2) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${Math.abs(+(+x).toFixed(d))}`;
const med = xs => { const a = xs.filter(fin).slice().sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };

// ── 1) 📝 성안 계획서 (순수) ────────────────────────────────────────────────────
//  pick: 후보 · plan: 성안 계획 (stop_price · target_price) · o: { cfg, w(대기 작전: 지정가), cap(손실 한도 %) }
//  → { entry: 'market'|'limit', px(진입 기준 값), stop, target, sizeX: 1, krw, time, cap, rt } | null (⚡스캘핑만)
export function planSheet(pick, plan, o = {}) {
  const cfg = o.cfg || {}, px0 = +pick?.ticker?.price, lim = o.w?.entry > 0 ? +o.w.entry : 0, px = lim || px0;
  if (!(px > 0) || !(plan?.stop_price > 0) || !(plan.stop_price < px) || o.sc === false) return null;
  const rt = fin(+cfg.feePct) && fin(+cfg.slippagePct) ? roundTripPct({ feePct: +cfg.feePct, slippagePct: +cfg.slippagePct }) : 0.18; // 🔧 검사: 글자 숫자도 (예전엔 '0.04'+'0.05' 이어 붙어 NaN)
  let stop = (px - plan.stop_price) / px * 100;
  stop = clamp(stop, SCALP.stopMin, SCALP.stopMax); // sizePlan(scalp) 과 같음
  let target = plan.target_price > px ? (plan.target_price / px - 1) * 100 : 0;
  target = tgtFit(target, stop, rt);
  let krw = null;
  try { const s = sizePlan({ price: px, plan, atrPct: pick.sf?.m5?.atrPct || pick.sim?.atr5 || 0.4, cfg, equity: +cfg.capitalKRW || 0, cash: Infinity, scalp: true }); krw = fin(s.krw) && s.krw > 0 ? s.krw : null; } catch { krw = null; }
  const cap = fin(+o.cap) && +o.cap > 0 ? +o.cap : SCALP.stopMax;
  return { entry: lim ? 'limit' : 'market', px: +px.toPrecision(8), stop: r3(stop), target: r3(target), sizeX: 1, off: 0, krw, time: SCALP.maxMin, cap: r3(cap), rt: r3(rt) };
}
// 목표 범위 (sizePlan scalp 과 같은 식): [max(손절×1.7, 비용×3), max(2.5, 손절×1.7)]
const tgtFit = (t, s, rt) => clamp(t, Math.max(s * SCALP.targetMult, rt * 3), Math.max(SCALP.targetMax, s * SCALP.targetMult));

// ── 2) 코드 한도 (순수) ─────────────────────────────────────────────────────────
//  e: { stop(Δ%p), target(Δ%p), size(×), off(%), time(Δ분) } → 한도 안 최종 계획서 (sheet 모양)
export function rpBound(sh, e = {}) {
  const s0 = sh.stop, t0 = sh.target, T0 = sh.time || SCALP.maxMin, cap = Math.min(SCALP.stopMax, sh.cap > 0 ? sh.cap : SCALP.stopMax);
  const lo = Math.min(s0, Math.max(SCALP.stopMin, s0 - RP.stopD)), hi = Math.max(lo, Math.min(s0 + RP.stopD, Math.max(s0, cap))); // 🛑 손실 한도보다 안 넓힘 (원래가 넓으면 그대로까지만)
  const stop = clamp(s0 + (fin(+e.stop) ? +e.stop : 0), lo, hi);
  const target = tgtFit(clamp(t0 + (fin(+e.target) ? +e.target : 0), t0 - RP.tgtD, t0 + RP.tgtD), stop, sh.rt ?? 0.18);
  const sizeX = clamp(fin(+e.size) && +e.size > 0 ? +e.size : 1, RP.sizeMin, RP.sizeMax);
  const off = clamp(fin(+e.off) ? +e.off : 0, -RP.offD, RP.offD);
  const time = Math.round(clamp(T0 + (fin(+e.time) ? +e.time : 0), Math.min(RP.timeMin, T0), T0)); // ⏱ 늘리지 않음 (60분 규칙)
  return { ...sh, stop: r3(stop), target: r3(target), sizeX: r2(sizeX), off: r2(off), time };
}
// 고친 값(Δ)만 한도 안으로: 최종 − 원래
//  목표 Δ 는 ±1%p 만 (그 사람 손절에 따른 목표 바닥은 합친 뒤 최종 손절로 다시 셈 → 손절 고침이 목표 표로 두 번 세지 않게)
export const rpDelta = (sh, e) => { const b = rpBound(sh, e); return { stop: r3(b.stop - sh.stop), target: r3(clamp(fin(+e?.target) ? +e.target : 0, -RP.tgtD, RP.tgtD)), size: b.sizeX, off: b.off, time: b.time - sh.time }; };

// ── 코드 리스크 팀이 고치는 숫자 (순수 · 리스크 팀 의견 + 후보 수치) ─────────────────────
//  태오(공격형): 놓치지 않게 시장가 · 상승 힘이 있으면 목표 +0.3 · 손절이 5분봉 ATR보다 좁으면 털리지 않게 넓힘(최대 +0.3)
//  서진(중립형): 손익 비율 (목표 − 비용) ÷ (손절 + 비용) 이 1.5 밑이면 목표를 1.5 까지 · 호가 차이 0.1%↑ 면 그 반만큼 아래 지정가
//  민호(보수형): 권하는 크기가 작을수록 손절을 좁힘 (×0.5 → −0.25%p · ATR보다 좁아지면 안 좁힘) · 큰 위험이면 시간 −15분 · 꼭대기 추격이면 −0.3% 아래 진입
export function codeEdit(who, v, sh, pick = {}) {
  if (!v || !sh) return null;
  const atr = +(pick.sf?.m5?.atrPct ?? pick.sim?.atr5), sp = +pick.book?.spreadPct, size = fin(+v.size_multiplier) ? clamp(+v.size_multiplier, RP.sizeMin, RP.sizeMax) : 1;
  const e = { stop: 0, target: 0, size, off: 0, time: 0, why: {} };
  if (who === 'AGGR') {
    if (fin(atr) && atr > sh.stop) { e.stop = r2(Math.min(0.3, atr - sh.stop)); e.why.stop = `손절 ${sh.stop}% < 5분봉 ATR ${atr}% → 흔들림에 안 털리게 ${sg(e.stop)}%p`; } else e.why.stop = '손절 그대로';
    if (v.approve !== false && size >= 0.9) { e.target = 0.3; e.why.target = `상승 힘이 살아 있어 목표 +0.3%p`; } else e.why.target = '목표 그대로';
    e.why.off = '놓치지 않게 바로 (시장가)'; e.why.time = '시간 그대로';
  } else if (who === 'NEUT') {
    const rt = sh.rt ?? 0.18, rr = (sh.target - rt) / (sh.stop + rt);
    if (rr < 1.5) { e.target = r2(Math.min(RP.tgtD, 1.5 * (sh.stop + rt) + rt - sh.target)); e.why.target = `손익 비율 ${r2(rr)} : 1 → 1.5 : 1 까지 목표 ${sg(e.target)}%p`; } else e.why.target = `손익 비율 ${r2(rr)} : 1 이라 그대로`;
    if (fin(sp) && sp >= 0.1) { e.off = -r2(Math.min(RP.offD, sp / 2)); e.why.off = `호가 차이 ${r2(sp)}% → 반만큼 아래 지정가 ${e.off}%`; } else e.why.off = '호가 차이 작아 바로';
    e.why.stop = '손절 그대로'; e.why.time = '시간 그대로';
  } else if (who === 'CONS') {
    const cut = r2(Math.min(RP.stopD, (1 - size) * 0.5)), room = fin(atr) ? Math.max(0, sh.stop - atr) : cut;
    e.stop = -r2(Math.min(cut, room)); e.why.stop = e.stop < 0 ? `권하는 크기 ×${size} → 손절 ${sg(e.stop)}%p 좁힘` : cut > 0 ? `좁히면 ATR ${atr}%보다 좁아 털림 → 그대로` : '손절 그대로';
    const big = v.approve === false || size <= 0.5;
    e.time = big ? -15 : 0; e.why.time = big ? '위험이 커 시간 −15분' : '시간 그대로';
    if ((v.risk_codes || []).includes('chasing_top')) { e.off = -0.3; e.why.off = '꼭대기 추격 → −0.3% 아래 지정가'; } else e.why.off = '바로';
    e.why.target = '목표 그대로';
  } else return null;
  e.why.size = `권하는 크기 ×${size}`;
  return e;
}
// AI 리스크 팀 답의 plan_edit → 같은 모양 (없으면 null → 코드로)
export function aiEdit(v) {
  const p = v?.plan_edit;
  if (!p || typeof p !== 'object') return null;
  const n = x => (fin(+x) ? +x : 0);
  return { stop: n(p.stop), target: n(p.target), size: fin(+p.size) && +p.size > 0 ? +p.size : (fin(+v.size_multiplier) ? +v.size_multiplier : 1), off: n(p.entry_off), time: n(p.time),
    why: { stop: String(p.stop_why || ''), target: String(p.target_why || ''), size: String(p.size_why || ''), off: String(p.entry_why || ''), time: String(p.time_why || '') } };
}
export const PLAN_EDIT_SCHEMA = ['stop', 'target', 'size', 'entry_off', 'time'];

// ── 3) 합치기 (순수) ────────────────────────────────────────────────────────────
//  eds: { AGGR, NEUT, CONS } (없는 사람은 null) → { o(원래), f(최종), ed(사람별 한도 안 Δ), why }
export function rpMerge(sh, eds = {}) {
  const ks = WHO.map(x => x[0]).filter(k => eds[k]);
  const ed = Object.fromEntries(ks.map(k => [k, rpDelta(sh, eds[k])]));
  const pick = f => med(ks.map(k => ed[k][f]));
  let stop = pick('stop') ?? 0;
  if (ed.CONS && ed.CONS.stop < 0) stop = Math.min(stop, ed.CONS.stop); // 🛡 민호가 좁히자고 하면 더 좁은 쪽
  const f = rpBound(sh, { stop, target: pick('target') ?? 0, size: pick('size') ?? 1, off: pick('off') ?? 0, time: pick('time') ?? 0 });
  return { o: sh, f, ed, why: Object.fromEntries(ks.map(k => [k, eds[k].why || {}])), at: Date.now() };
}
// 사람 한 명 고침만 넣은 계획서 (누가 도움이 됐나)
export const rpOne = (rp, k) => (rp?.ed?.[k] ? rpBound(rp.o, rp.ed[k]) : null);

// 한 줄 글
export const sheetLine = s => (s ? `${s.entry === 'limit' ? `⏳ 지정가 ${s.px}원` : '바로(시장가)'}${s.off ? ` ${sg(s.off)}%` : ''} · 손절 −${s.stop}% · 목표 +${s.target}% · 크기 ×${s.sizeX}${s.krw ? ` (약 ${Math.round(s.krw * s.sizeX).toLocaleString()}원)` : ''} · ${s.time}분` : '');
// 고친 칸만 [칸, 글] (edLine · edSay 가 같은 글을 씀 → 숫자 똑같음)
export const edParts = d => (d ? [['stop', d.stop ? `손절 ${sg(d.stop)}%p` : ''], ['target', d.target ? `목표 ${sg(d.target)}%p` : ''], ['size', d.size < 1 ? `크기 ×${d.size}` : ''], ['off', d.off ? `진입 ${sg(d.off)}%` : ''], ['time', d.time ? `시간 ${d.time > 0 ? '+' : '−'}${Math.abs(d.time)}분` : '']].filter(x => x[1]) : []);
export const edLine = d => (d ? edParts(d).map(x => x[1]).join(' · ') || '고칠 것 없음' : '의견 없음');
// 🗣 v226.25 말용 짧은 이유 (이미 계산된 why → 짧은 한국어 · 숫자는 글자 그대로 · 말만 · 계산엔 안 씀)
//  코드 리스크 팀(codeEdit) why 는 모양을 알아서 짧게 바꿈 · AI(aiEdit *_why)나 모르는 글은 첫 마디만 25자까지 (숫자 중간에서 안 자름)
export const WHY_MAX = 25, SAY_MAX = 79; // 말 한 줄: 앞머리 '🛡 숫자 고치기: '(11자)까지 90자 안
const WHY_MAP = [
  [/5분봉 ATR ([\d.]+)%/, m => `흔들림 ${m[1]}%라 털리면 안 돼요`],
  [/^상승 힘이 살아 있어/, () => '상승 힘 살아 있음'],
  [/^상승 힘이 (\d+(?:\.\d+)?)점뿐/, m => `상승 힘 ${m[1]}점뿐`], // 🩹 v226.25 고침 1: 25자 자르면 '…이유는…'만 남아 '없어요'(부정)가 빠짐
  [/^손익 비율 (−?-?[\d.]+):1 → 1\.5:1/, m => `손익 비율 ${m[1]}:1이라 1.5:1로`],
  [/^손익 비율 (−?-?[\d.]+):1 이라 그대로/, m => `손익 비율 이미 ${m[1]}:1`],
  [/^호가 차이 ([\d.]+)% →/, m => `호가 차이 ${m[1]}%라 아래서`],
  [/^호가 차이 작아 바로/, () => '호가 차이 작음'],
  [/^권하는 크기 ×[\d.]+ → 손절/, () => '크기 줄여 손절도 좁힘'], // 🩹 숫자(크기)를 두 번 말하지 않게
  [/^좁히면 ATR ([\d.]+)%보다 좁아 털림/, m => `ATR ${m[1]}%보다 좁히면 털림`],
  [/^위험이 커 시간/, () => '위험이 커서'],
  [/^꼭대기 추격/, () => '꼭대기 추격'],
  [/^놓치지 않게 바로/, () => '놓치지 않게 바로'],
  // 🩹 v226.25 고침 2: 민호(코드) 의견 첫 마디 '손실 요인 −0.2' · '위험 2개 · …'는 개발 말 → 쉬운 말로
  [/^위험 (\d+)개(?![\d가-힣])/, m => `위험 ${m[1]}개라 작게`],
  [/^아슬아슬 (\d+)개(?![\d가-힣])/, m => `아슬아슬한 위험 ${m[1]}개`],
  [/^손실 요인 −?-?[\d.]+/, () => '손실 위험 있어 작게'],
];
const WHY_NIL = /^(?:(?:손절|목표|시간|진입|크기)\s*)?(?:그대로|바로)$/;
export function whyShort(t, f = '') {
  let s = String(t ?? '').replace(/\s+/g, ' ').replace(/[()]/g, '').replace(/(\d) ?: ?(\d)/g, '$1:$2').trim(); // '1.16 : 1' → '1.16:1' (같은 말 같은 모양)
  if (!s || WHY_NIL.test(s)) return '';
  if (f === 'size' && /^권하는 크기 ×[\d.]+$/.test(s)) return ''; // 숫자 그대로 다시 말하는 건 이유가 아님
  for (const [re, fn] of WHY_MAP) { const m = s.match(re); if (m) return fn(m); }
  s = s.split(/ → | \/ |(?<!\d)\.|\.(?!\d)|[!?。\n]/)[0].trim(); // 소수점(0.3)에서는 안 자름
  if (!s || WHY_NIL.test(s)) return '';
  if (s.length <= WHY_MAX) return s;
  let c = s.slice(0, WHY_MAX - 1);
  // 🩹 v226.25 고침 1: 다음 글자가 ',' 여도(1,234|,567원) 숫자 중간 → 앞 칸(띄어쓰기)에서 자름 (안 그러면 '1,234…'처럼 틀린 숫자)
  if (/[\d.,%]/.test(s[WHY_MAX - 1]) && /[\d.,]$/.test(c)) { const i = c.lastIndexOf(' '); c = i > 4 ? c.slice(0, i) : c.replace(/[\d.,]+$/, ''); }
  // 🩹 v226.25 고침 2: 숫자 조각(부호·단위 포함)이 잘리면 그 조각 통째로 뺌 → '크기 ×…' · '손절 −…' · '0.25%…'(원래 %p) 같은 반쪽 안 남김
  c = c.trimEnd();
  const tok = c.slice(c.lastIndexOf(' ') + 1), nx = s[c.length];
  if (nx && nx !== ' ' && /[\d×−+~±%]/.test(tok)) { const i = c.lastIndexOf(' '); c = i > 4 ? c.slice(0, i) : c.slice(0, c.length - tok.length); }
  c = c.replace(/[\s×−+~±:\-]+$/, '');
  return `${c}…`;
}
// 🩹 v226.25 고침 1: 한도 전 원래 고침(raw · codeEdit/aiEdit 값)과 한도 안 고침(d = rp.ed) 비교 (말만)
const ED_F = ['stop', 'target', 'off', 'time'];
const rawZero = (r, f) => (f === 'size' ? !(fin(+r?.size) && +r.size !== 1) : !(fin(+r?.[f]) && +r[f] !== 0)); // 처음부터 안 고친 칸
const cutBy = (d, r, f) => (f === 'size' ? fin(+r?.size) && Math.abs(Math.min(+r.size, 1) - d.size) > 1e-9 : fin(+r?.[f]) && Math.abs(+r[f] - (d[f] || 0)) > 1e-9); // 한도에 걸려 숫자가 바뀐 칸
const numIn = (s, x) => fin(+x) && +x !== 0 && new RegExp(`(?<![\\d.])${String(Math.abs(+x)).replace('.', '\\.')}(?![\\d])`).test(s);
const NOT_KEEP = /^(?:놓치지 않게 바로|꼭대기 추격|위험이 커서)/; // 고칠 것 없음의 이유가 아닌 말 (주문 방식 · 고치려던 이유)
// 🗣 한 사람 고침 말: 고친 칸마다 바로 뒤에 (짧은 이유) · 고칠 것 없으면 '고칠 것 없음 (이유 하나)' · SAY_MAX(79자 · 앞머리까지 90자) 넘으면 뒤 칸 이유부터 뺌 (숫자는 안 뺌)
//  raw(없으면 d): 한도에 걸려 숫자가 바뀐 칸은 이유 속 원래 숫자를 말하지 않음('한도까지') · 고치려다 한도에 막혀 0이 된 칸의 이유는 '고칠 것 없음' 이유로 안 씀
export function edSay(d, why = {}, raw = null) {
  if (!d) return '의견 없음';
  const w = why || {}, r = raw || d, ps = edParts(d);
  if (!ps.length) {
    const rs = ['target', 'stop', 'off', 'time', 'size'].filter(f => rawZero(r, f)).map(f => whyShort(w[f], f)).filter(x => x && !NOT_KEEP.test(x));
    const blocked = [...ED_F, 'size'].some(f => !rawZero(r, f));
    const x = rs[0] || (blocked ? '한도라 그대로' : '');
    return `고칠 것 없음${x ? ` (${x})` : ''}`;
  }
  const rs = ps.map(([f]) => { const t = whyShort(w[f], f); return t && cutBy(d, r, f) && numIn(t, r[f]) ? '한도까지' : t; });
  rs.forEach((t, i) => { if (t && rs.slice(0, i).some(u => u && (u.includes(t) || t.includes(u)))) rs[i] = ''; }); // 같은 이유 두 번 안 말함
  const line = () => ps.map(([, t], i) => (rs[i] ? `${t} (${rs[i]})` : t)).join(' · ');
  for (let i = rs.length - 1; line().length > SAY_MAX && i >= 0; i--) rs[i] = '';
  return line();
}
export function rpNote(rp, ok, live = false) {
  if (!rp) return null;
  const items = [{ t: `📝 코드 원래: ${sheetLine(rp.o)}` }, ...WHO.map(([k, n]) => ({ t: `🛡 ${n}: ${edLine(rp.ed[k])}`, body: rp.why?.[k] ? Object.values(rp.why[k]).filter(Boolean).join(' / ') : '' })),
    { t: `${ok ? '✅' : '✖'} 최종: ${sheetLine(rp.f)}`, body: `합치기: 칸마다 가운데값 · 손절은 민호가 좁히면 더 좁은 쪽 · ${ok ? '승우 결재' : '승우 관망이라 안 씀'} · ${live ? '🟢 실전 (주문에 씀)' : '그림자 (주문은 원래 계획서)'}` }];
  return { h: '📝 계획서 (코드 계산 → 🛡 리스크 팀 숫자 고치기 → ✅ 승우)', items };
}
// 보유에 붙일 작은 모양
export const rpSlim = rp => (rp?.o && rp?.f ? { o: rp.o, f: rp.f, ed: rp.ed, ...(rp.live ? { live: 1 } : {}) } : null);

// ── 5) 같은 1분봉으로 다시 셈 (순수) ─────────────────────────────────────────────
//  bars: [{ t, o, h, l, c }] · o: { from(산 때 ms), e(바로 샀을 값), stop, target, time(분), off(%), sizeX, rt }
//  진입: off < 0 → e×(1+off) 지정가 · 산 때 뒤에 시작한 1분봉(5분 안)의 저가가 그 값 −0.03% 밑이면 그 값에 삼 (아니면 안 삼 → 결과 0) · 그 밖엔 e 에 바로
//   🔧 검사: 산 때 전에 열린 봉(산 때가 든 봉 · 정각이면 앞 봉)은 안 봄 (미리 본 눌림으로 사지 않게)
//   🔧 검사: 산 봉 안에서 저가가 손절선까지 갔으면 손절 (보수적 · 예전엔 산 봉을 건너뜀)
//  보유: backtest.simTrade (실전 risk.scalpExit 와 같은 순서: 손절 먼저 · 목표 · 본전 보호 · 20분 점검 · 추적 · 시간 한도)
//   실전과 다른 점 (카드·README 에 적음): 일부 익절(tp3 · 나눠 팔기) · 가짜 급락 손절 · 🔬 손절 넓히기 · 더 들고 가기 · 매도 회의는 안 셈
//  → { filled, ep, px, why, net(비용 뺀 %), res(net × 크기) } | null (봉 모자람)
export function rpSim(bars, o = {}) {
  const xs = (bars || []).filter(b => b && fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);
  if (!xs.length || !(o.e > 0) || !(o.stop > 0) || !(o.target > 0)) return null;
  const rt = fin(o.rt) ? o.rt : 0.18, sz = fin(o.sizeX) ? o.sizeX : 1;
  const out = (ep, px, why) => { const net = r3((px / ep - 1) * 100 - rt); return { filled: true, ep, px, why, net, res: r3(net * sz) }; };
  let ep = o.e, t0 = o.from;
  if (o.off < 0) {
    const L = o.e * (1 + o.off / 100), m0 = Math.ceil(o.from / 60e3) * 60e3;
    const b = xs.find(x => x.t >= m0 && x.t < o.from + RP.fillMin * 60e3 && (x.l > 0 ? x.l : x.c) <= L * (1 - RP.fillThru / 100));
    if (!b) return { filled: false, ep: null, px: null, why: 'nofill', net: 0, res: 0 };
    ep = L;
    if ((b.l > 0 ? b.l : b.c) <= L * (1 - o.stop / 100)) return out(ep, L * (1 - o.stop / 100), 'stop'); // 산 봉 안 손절
    t0 = b.t + 60e3;
  }
  const kb = xs.map(b => ({ t: kstTo(b.t), open: b.o > 0 ? b.o : b.c, high: b.h > 0 ? b.h : b.c, low: b.l > 0 ? b.l : b.c, close: b.c }));
  const time = Math.max(1, Math.round(o.time || SCALP.maxMin));
  const r = simTrade(kb, ep, t0, { stopPct: o.stop, targetPct: o.target, rtPct: rt, maxMin: time, checkMin: Math.min(SCALP.checkMin, time) });
  if (!r) return null;
  return { ...out(ep, r.px, r.why), net: r3(r.pct), res: r3(r.pct * sz) };
}
export const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);
// 대기 줄 채점: 원래 · 최종 · 사람별 → 줄
export function rpGrade(p, bars) {
  // 🔧 v226.9 검사: 크기는 안 곱함 (승우 크기 = 리스크 팀 크기 가운데값이 이미 실제 주문에 들어감 → 원래 ×1 과 비교하면 손해 거래에서 크기만으로 '나음'이 됨)
  //  → 원래 · 최종 · 실제 모두 같은 단위 (한 번 거래의 비용 뺀 %) · 비교는 손절 · 목표 · 진입 · 시간만
  const run = s => (s ? rpSim(bars, { from: p.from, e: p.e, stop: s.stop, target: s.target, time: s.time, off: s.off, sizeX: 1, rt: p.rt }) : null);
  const a = run(p.rp.o), b = run(p.rp.f);
  if (!a || !b) return null;
  const mm = {};
  for (const [k] of WHO) { const one = rpOne(p.rp, k), r = run(one); if (r) mm[k] = r3(r.res - a.res); }
  return { t: p.t, m: p.m, o: a.res, f: b.res, diff: r3(b.res - a.res), act: p.act, nf: b.filled ? 0 : 1, why: b.why, mm, ...(p.live ? { live: 1 } : {}) };
}

// ── 저장 ──────────────────────────────────────────────────────────────────
const blank = () => ({ rows: [], pend: [] });
export function rpLoad() {
  try { const v = load(RP.key, null); return v && typeof v === 'object' ? { rows: Array.isArray(v.rows) ? v.rows : [], pend: Array.isArray(v.pend) ? v.pend : [] } : blank(); } catch { return blank(); }
}
export function rpSave(v) { try { v.rows = v.rows.slice(-RP.keep); v.pend = v.pend.slice(-RP.pendMax); save(RP.key, v); } catch { /* 기록만 */ } PROOF = null; return v; }

// ── 6) 증명 ─────────────────────────────────────────────────────────────────
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
let PROOF = null;
export const RPL = { live: false };
export const rpReset = () => { PROOF = null; RPL.live = false; };
export function rpProof(v = rpLoad(), now = Date.now(), o = {}) {
  if (!o.fresh && PROOF && now - PROOF.at < RP.proofMs) return PROOF;
  const R = (v?.rows || []).filter(r => !r.live && fin(r.diff) && fin(r.t));
  const st = statA(aggSum(R.map(r => [1, r.diff, r.diff * r.diff])));
  const byDay = new Map(); for (const r of R) { const d = kday(r.t); byDay.set(d, (byDay.get(d) || 0) + r.diff); }
  const dm = [...byDay.values()], B = dm.length, ds = statA(aggSum(dm.map(x => [1, x, x * x]))), crit = riskCrit(B, RP.tBase);
  let ok = false, why;
  if (st.n < RP.minRows) why = `그림자 ${st.n}/${RP.minRows}줄`;
  else if (B < RP.minDays) why = `${B}/${RP.minDays}일`;
  else if (!(st.m > 0)) why = `평균 차이 ${st.m}% ≤ 0`;
  else if (!(ds.t >= crit)) why = `하루 묶음 t ${ds.t} < ${r2(crit)} (운일 수 있음)`;
  else { const rb = verdict(R.map(r => ({ t: r.t, net: r.diff }))); ok = rb.st === 'ok'; why = ok ? `평균 +${st.m}% · 하루 t ${ds.t} · ${rb.badge}` : `🧪 운 거르기 ${rb.st === 'few' ? '표본 부족' : '안 됨'} (${rb.why})`; }
  const LV = (v?.rows || []).filter(r => r.live && fin(r.diff) && now - (r.t || 0) <= RP.liveDays * 86400e3).slice(-RP.liveN), ls = r3(LV.reduce((a, r) => a + r.diff, 0));
  if (ok && LV.length >= RP.liveMin && ls < 0) { ok = false; why = `실전 최근 ${LV.length}번 합계 ${ls}% → 그림자로 되돌림`; }
  if (ok && !refLive('rPlan', true, () => ({ t: ds.t, df: B - 1, rows: R.map(r => ({ m: r.m, at: r.t, v: r.diff })) }), { ko: '📝 계획서 실전', now })) { ok = false; why = refWhy('rPlan') || RF_SAY; } else if (!ok) refLive('rPlan', false); // 🧮 v228.92 심판 보류 → 그림자
  return (PROOF = { at: now, ok, why, n: st.n, need: RP.minRows, m: st.m, B, t: ds.t, crit: r2(crit), live: (v?.rows || []).filter(r => r.live).length });
}
export function rpArm(cfg = {}, v = rpLoad(), now = Date.now()) { RPL.live = rpMode(cfg) === 'auto' && rpProof(v, now).ok; return RPL.live; }

// 실전에서 쓸 숫자 (증명 + ⚙ 자동일 때만 · 아니면 null → 주문은 예전 그대로)
//  → { plan(손절·목표 가격), dip(눌림 %), time } · 진입 기준 값 price 에서 다시 셈
//  🔧 검사: 크기는 안 줌 (승우 크기 = 리스크 팀 크기 가운데값이 이미 guard 로 들어감 → 두 번 줄이지 않게 · 증명도 크기 없이 함)
export function rpLiveFor(rp, cfg, price, scalp = true) {
  if (!RPL.live || rpMode(cfg) !== 'auto' || !scalp || !rp?.f || !(price > 0)) return null;
  const f = rp.f;
  return { plan: { stop_price: price * (1 - f.stop / 100), target_price: price * (1 + f.target / 100) }, dip: f.off < 0 ? -f.off : 0, time: f.time };
}

// ── 5) 보고 카드 ────────────────────────────────────────────────────────────
export function rpStats(v = rpLoad()) {
  const R = (v?.rows || []).filter(r => fin(r.diff));
  const avg = k => (R.length ? r3(R.reduce((a, r) => a + (fin(r[k]) ? r[k] : 0), 0) / R.length) : null);
  const win = R.length ? Math.round(R.filter(r => r.diff > 0).length / R.length * 100) : null, lose = R.length ? Math.round(R.filter(r => r.diff < 0).length / R.length * 100) : null;
  const mm = Object.fromEntries(WHO.map(([k]) => { const xs = R.map(r => r.mm?.[k]).filter(fin); return [k, xs.length ? r3(xs.reduce((a, b) => a + b, 0) / xs.length) : null]; }));
  return { n: R.length, o: avg('o'), f: avg('f'), act: avg('act'), diff: avg('diff'), win, lose, mm, nf: R.filter(r => r.nf).length };
}
export function rpBoardText(cfg = {}, v = rpLoad(), now = Date.now()) {
  const mode = rpMode(cfg), p = rpProof(v, now), s = rpStats(v), pd = v.pend?.length || 0;
  const st = mode === 'off' ? '⚙ 꺼짐' : RPL.live ? `🟢 실전 (${p.live}번)` : mode === 'shadow' ? `그림자 ${p.n}/${p.need} (⚙ 그림자 · ${p.why})` : `그림자 ${p.n}/${p.need} (${p.why})`;
  if (!s.n) return `📝🛡 리스크 팀 계획서: ${st}${pd ? ` · 채점 대기 ${pd}` : ''} · 아직 채점한 거래 없음`;
  const help = WHO.map(([k, n]) => `${n} ${s.mm[k] == null ? '—' : sg(s.mm[k], 3)}`).join(' · ');
  return `📝🛡 리스크 팀 계획서: ${st} · ${s.n}번 · 비용 뺀 평균 (한 번 거래 % · 크기 뺌 · 출구는 단순 규칙이라 대략): 최종 ${sg(s.f, 3)}% vs 원래 ${sg(s.o, 3)}% vs 실제 ${sg(s.act, 3)}% · 최종이 나음 ${s.win}% (못함 ${s.lose}%)${s.nf ? ` · 지정가 못 산 ${s.nf}번` : ''} · 도움(원래 대비): ${help}${pd ? ` · 채점 대기 ${pd}` : ''}`;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
export const methods = {
  // 1분마다: 실전 스위치 · 대기 줄 하나 채점 (기다리지 않음)
  rpTick(now = Date.now()) {
    if (now - (this.rpAt || 0) < RP.everyMs) return;
    this.rpAt = now;
    try { rpArm(this.cfg || {}, undefined, now); } catch { RPL.live = false; }
    if (!this.rpBusy && this.api?.candles && rpMode(this.cfg) !== 'off') { this.rpBusy = true; this.rpGradeOne(now).catch(() => {}).finally(() => { this.rpBusy = false; }); }
  },
  async rpGradeOne(now = Date.now()) {
    const v = rpLoad(), P = v.pend;
    v.pend = P.filter(p => now - p.until <= RP.gradeMaxMs);
    const p = v.pend.find(x => now >= x.until + RP.gradeLagMs);
    if (!p) { if (v.pend.length !== P.length) rpSave(v); return null; }
    const late = now - p.from > 195 * 60e3, n = Math.min(200, Math.ceil(((late ? p.until : now) - p.from) / 60e3) + 8);
    let raw;
    try { raw = await this.api.candles(p.m, 1, n, late ? new Date(p.until + 60e3 + 9 * 3600e3).toISOString().slice(0, 19) : ''); } catch { return null; }
    const g = rpGrade(p, barsOf(raw)), w = rpLoad();
    w.pend = w.pend.filter(x => !(x.t === p.t && x.m === p.m)).filter(x => now - x.until <= RP.gradeMaxMs);
    if (g) w.rows.push(g);
    rpSave(w);
    return g;
  },
  // 보유 끝 (전량): 계획서가 붙은 ⚡스캘핑 보유만 · 실제 결과(수수료 뺌)와 같이 대기 줄
  //  🔧 검사: pct = 엔진이 넘긴 전체 수익률 (일부 매도 · 절반 익절 포함 · 수수료 뺌) · 없으면 마지막 매도 값으로
  rpClose(pos, f, now = Date.now(), pct = null) {
    try {
      if (!pos?.rp?.o || !pos.rp.f || pos.mode === 'hand' || !(f?.avg > 0) || !(pos.entry > 0) || rpMode(this.cfg) === 'off') return null;
      const e = pos.px0 > 0 ? +pos.px0 : +pos.entry, from = pos.t0 > 0 ? +pos.t0 : +pos.openedAt, fee = fin(+this.cfg?.feePct) ? 2 * this.cfg.feePct : 0.08;
      const v = rpLoad(), T = Math.max(pos.rp.o.time || SCALP.maxMin, pos.rp.f.time || 0);
      v.pend.push({ t: now, m: pos.market, from, until: from + (T + RP.fillMin) * 60e3, e, rt: pos.rp.o.rt ?? 0.18, act: r3(fin(pct) ? pct : (f.avg / pos.entry - 1) * 100 - fee), rp: { o: pos.rp.o, f: pos.rp.f, ed: pos.rp.ed || {} }, ...(pos.rp.live ? { live: 1 } : {}) });
      rpSave(v);
      return true;
    } catch { return null; }
  },
  rpLines(now = Date.now()) { try { return [rpBoardText(this.cfg || {}, undefined, now)]; } catch { return []; } },
};
