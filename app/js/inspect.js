// 🔍 감사관 다인 (코드 · AI 0원 · 검사원 4명을 합친 직원 · 그림자 먼저 → 증명되면 거부권)
//  ① 검사원 4명: 사기 쪽 🚀 이어가는 힘 · 💰 남는 몫 | 안 사기 쪽 🏔 꼭대기 · 🎭 가짜 신호
//     각자 자기 숫자만 봄 (🧮 숫자표의 일부 · 직원 점수 포함). 점수판 합계·문턱·다른 검사원·뉴스 글·시장 분위기·교훈은 안 봄
//     주장 = 🧮 고정 규칙(numCal) 중 자기 쪽·자기 숫자 규칙이 지금 숫자에서 맞을 때만 (코드가 표 값으로 검산 · 주장한 숫자는 안 믿음)
//     세기 = 그 규칙의 차이·t (0~1) · 검사원 세기 = 센 것부터 1 · ½ · ¼ … 더함 (최대 1.5)
//  ② 판정 (감사관 다인 · 코드): P = Σ 사기 쪽 무게×세기 · C = Σ 안 사기 쪽 → C − P ≥ 0.25 면 '안 사기',
//     그 안 사기를 🏔 '이미 오름' 규칙이 이끌었으면 '🪝 대기' · 아니면 '사기' (반만 사기는 없음: 크기 바닥 50%라 효과 없음)
//  ③ 무게: 검사원마다 '말했을 때 − 안 말했을 때' 결과 차이 (문턱 위 묶음 · 한국 날짜 칸 · m·B/(B+8)) → 1 + m̃/0.4 (0~2 · 음수 없음)
//     전체가 다 지는 날도 말했든 안 했든 같이 져서 무게가 저절로 안 움직임 · 규칙 + 무게 = 감사 버전 pv (증명 중엔 고정)
//  ④ 기록: 점수판 TEAM 줄마다 ip { v: B 사기|N 안 사기|W 대기, P, C, pv, f(맞은 규칙 중 센 것 3개), i(말한 검사원), a(회의실 매수),
//       x(승우 결재 전에 걸러 회의실 매수를 모름 → 증명·되돌리기 비교에서 뺌), au(🎲 표본 감사: 걸렀지만 회의실 판단을 기록함) }
//  ⑤ 증명 = 거부권: 회의실이 실제로 살 후보(승우 매수 + 확신 기준 · ip.a) 안에서 비교 · 값 = −xr (안 샀으면 아낀 몫)
//     실력: 한국 날짜마다 (다인이 '안 사기'한 것 평균 − '사기'로 통과시킨 것 평균) → 그 날짜 차이들의 t ≥ 기준(p 0.01) · 앞뒤 절반 + · 안 자른 값도 +
//       (회의실 매수가 다 지는 날엔 아무렇게나 막아도 '아낀 몫'이 + 라서, 막은 것이 통과시킨 것보다 나빠야 실력)
//     크기: 막은 것 평균도 손해여야 (아낀 몫 + · 안 자른 값도 +) · 거부 묶음 20개↑ · 두 쪽이 다 있는 날짜 8일↑ · 하루 한 번 · 2번 연속
//       (날짜 8일: 예측 기록의 점수판 자리는 약 9~10일 치라 10일이면 늘 경계에 걸림 · t 기준은 날짜 수에 맞춰 저절로 높아짐)
//     🪝 대기는 어느 쪽에도 안 셈 (실전에서도 눌림에 오면 사니까 '막은 것'이 아님)
//  ⑥ 실전 (⚙ inspectPanel 자동 · ⚡스캘핑): 회의실이 사기로 했는데 '안 사기' → 안 삼 · '🪝 대기' → 🪝 눌림 대기 (위로 돌파 대기는 안 씀)
//     되돌리기: 최근 14일 실전에서 실력(막은 것 − 통과시킨 것)이나 크기(막은 것 아낀 몫)가 날짜 평균 < 0 이고 t ≤ −1 → 그림자로 (새 버전으로 처음부터 다시 증명)
//  ⑦ 순서 (v168): 증명되면(⑥과 같은 조건) 다인이 리스크 팀 다음 · 승우 결재 전에 감사 (inspPre · agents.js judge)
//     🧭 v171 도현 2: 증명되면 토론 전에 감사 (stage 'pre') · '안 사기' → 토론·도현·성안·리스크 팀·승우·선발대 없음 (기록 ip.pre · x)
//       🎲 표본 감사면 회의를 끝까지 기록만 (ip.cf · au · 절대 안 삼) · '사기'·'🪝 대기' → 보통 회의 (같은 판정 객체 · 다시 말하지 않음)
//     '안 사기' → 승우 안 부름 (AI 아낌 · 승우도 못 뒤집음) · '🪝 대기'·'사기' → 승우에게 한 줄로 알림 (대기는 매수 때 그대로 🪝 눌림 대기로 지킴)
//     정직한 기록: 거른 후보 4개 중 1개(회의 시각·코인으로 정하는 🎲 표본 감사)는 승우를 그대로 불러 판단만 기록 (절대 안 삼) →
//       증명·되돌리기는 회의실 판단을 아는 줄(ip.a 있음)만 씀 · 거른 후보의 승우 비용 약 75% 아낌
//     증명 전(그림자 · ⚙ 그림자·끔)엔 예전 그대로: 다인은 말만 하고(그림자 표시) 어떤 AI 지시문에도 안 들어감
//     매수 직전 거부권을 안 거치는 길(🚩 선발대 · 대기 작전 도착 매수 · ⏱ 타이밍 맛보기 · 🔁 재회의)은 증명된 '안 사기'·'🪝 대기' 코인엔 안 엶
//       (도현에서 멈춘 후보 · 🪝 대기 한 줄 뒤 승우 관망 포함 · engine inspHeld) → 예전보다 더 사거나 AI를 더 쓰지 않음
import { load, save, isEvidenceTeam } from './store.js';
import { preds, trades, STRONG } from './journal.js';
import { CATALOG, CAT, COMBOS, STAFF, numTable, verifyClaim, loadCal, provZero, numCalNow, calRO, numStats, recalibrate, ruleKo, clusterRows, REPLAY, CAL, tTail, tCrit, nbOf, replayStats, calibrate, numAutoTick, calMsg, autoText } from './numbers.js';
import { nameOf } from './names.js';
import { isScalp } from './sim.js';
import { CHASE, chaseDepth, chaseTune, chaseLog } from './entry.js';
import { dpInsp } from './dainpass.js'; // 🏅 v228.175 고득점 다인 통과
import { flagsOf, terrible, terrOn, winRead, winPush, flipKo } from './inspterr.js'; import { warnBlock } from './market.js'; // ⛔ v228.16 입뺀은 형편없는 코인만
import { ruleDaily, ruleOffIds, ruleState, RULE, grayDaily, grayHalf, grayState, GRAY, ydMode } from './inspplus.js'; // 🔍 v226.19 📏 규칙 하나씩 채점 · 🌫 회색 구간 ×0.5

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
export const kstDay = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');

// ── ① 검사원 ────────────────────────────────────────────────────────────────
// 숫자 묶음 (🧮 CATALOG 키): 차트 꼭대기 · 거래·체결 · 시장 · 남는 몫 · 직원 점수
const EXT = ['r5', 'r15', 'r30', 'r60', 'atrMove', 'pos', 'rsi', 'vwap', 'box', 'upBars', 'ema', 'trend'];
const FLOW = ['valX', 'volX', 'buy', 'buy1', 'pace', 'depth', 'mfi', 'obvS', 'ubBuy', 'ubPace']; // 🧾 업비트 체결 쏠림도 거래·체결 숫자
const KP = ['kpm', 'kp15', 'kp60', 'kpf']; // 🌏 v175 김프 (기록만 · 🧮 규칙을 새로 맞춘 뒤부터 씀)
const MKT = ['btc15', 'kgap', 'fund', 'oi', 'spread', 'noise20', 'oi5', 'oi30', 'tk5', 'ls5', ...KP];
const VP = ['vpUp', 'vpGap'], CAP = ['mcapB', 'floatPct', 'fdvX']; // 📊 매물대 (남는 몫) · 시가총액·유통량
const VALUE = ['rr', 'tpRoom', 'upLeft', 'bnLeft', 'wall', 'stopAtr', 'reMin', 'edge', 'knnEv', 'knnWin', 'mcEv'];
const sc = ks => ks.map(k => `sc_${k}`);
const ALL = CATALOG.map(d => d.key);
const HOTX = ['r15_buyLo', 'box_valLo', 'vwap_valLo', 'val_buyLo', 'pos_rsiHot'];
// 자기 숫자 = 규칙을 쓸 수 있는 칸 (hi: '이상' 규칙 · lo: '이하' 규칙 · combos: 두 숫자 함께) · 쪽(pro·con)마다 (숫자, 방향) 주인은 하나
const I = (id, code, ico, ko, side, ask, hi, lo, combos) => Object.freeze({
  id, code, ico, ko, side, ask, hi: Object.freeze(hi), lo: Object.freeze(lo), combos: Object.freeze(combos),
  keys: Object.freeze([...new Set([...hi, ...lo, ...combos.flatMap(c => { const x = COMBOS.find(y => y.id === c); return x ? [x.metric, x.and.metric] : []; })])].filter(k => CAT[k])),
});
export const INSPECTORS = Object.freeze([
  I('go', 'g', '🚀', '이어가는 힘', 'pro', '오르는 힘·돈이 이어지나', [...EXT, ...FLOW, ...MKT, ...sc(['TARO', 'TC', 'DIANA', 'TAPE', 'Q'])], [], HOTX),
  I('room', 'r', '💰', '남는 몫', 'pro', '사고 나서 남을 몫이 있나 (덜 오른·조용한 후보 포함)', [...VALUE, ...VP, ...CAP, ...sc(['NOVA', 'LEVI', 'VIBE'])], ALL, ['calm_buyHi']),
  I('top', 't', '🏔', '꼭대기', 'con', '이미 꼭대기를 쫓고 있나', [...EXT, 'btc15', 'kgap', 'fund', 'oi', 'oi5', 'oi30', 'tk5', 'ls5', ...KP, ...sc(['TARO', 'TC', 'VIBE', 'Q'])], ['rr', 'tpRoom', 'upLeft', 'bnLeft', 'wall', 'stopAtr', ...VP], ['pos_rsiHot']),
  I('fake', 'k', '🎭', '가짜 신호', 'con', '좋아 보이는 신호가 가짜인가 (돈·체결이 안 따라옴)', [...FLOW, 'spread', 'noise20', ...VALUE, ...VP, ...CAP, ...sc(['DIANA', 'TAPE', 'NOVA', 'LEVI'])],
    [...EXT, ...FLOW, ...MKT, 'reMin', 'edge', 'knnEv', 'knnWin', 'mcEv', ...CAP, ...sc(STAFF)], ['r15_buyLo', 'box_valLo', 'vwap_valLo', 'val_buyLo', 'calm_buyHi']),
]);
export const INSP_BY = Object.freeze(Object.fromEntries(INSPECTORS.map(x => [x.id, x])));
export const VERDICT_KO = { B: '사기', N: '안 사기', W: '🪝 대기' };
// gap: 안 사기 − 사기 차이 · sMax: 검사원 세기 한도 · strC/strT: 규칙 세기 1 이 되는 차이(%p)·t · wDen·shrink·wMax·wMinB: 무게 · hot: 너무 자주 말함 경고
//  fTop: 기록할 규칙 수 (센 것부터 3개 · 카드 '최근 후보' 2개 · '주장에 씀' 셈용 — 무게·증명은 i·v·a 만 써서 다 남길 필요 없음)
//  gapTmp: 🧮 임시 규칙(v192.1)일 때 더 엄격한 차이 (확실한 '안 사기'만 거름 · 🪝 대기 없음)
export const INSP = { gap: 0.25, gapTmp: 0.5, sMax: 1.5, decay: 0.5, strC: 0.5, strT: 3, wDen: 0.4, shrink: 8, wMax: 2, wMinB: 3, hot: 0.9, fTop: 3 };
// 이 규칙의 주인 검사원 id (쪽이 다르거나 목록 밖이면 null)
export function ownerOf(rule) {
  if (!rule || (rule.side !== 'pro' && rule.side !== 'con')) return null;
  const x = INSPECTORS.find(i => i.side === rule.side && (rule.and ? i.combos.includes(rule.id) : (rule.op === '>=' ? i.hi : rule.op === '<=' ? i.lo : []).includes(rule.metric)));
  return x ? x.id : null;
}
// 규칙 세기 0~1: 차이 0.5%p · t 3 이면 1
//  🔧 v192.1 k: 🧮 임시 규칙만 (믿는 정도 0~1 · 정식 규칙엔 없음 → 예전 그대로)
export const ruleStr = r => r3(clamp(Math.abs(+r?.contrast || 0) / INSP.strC, 0, 1) * clamp(Math.abs(+r?.t || 0) / INSP.strT, 0, 1) * (r?.k != null && fin(+r.k) ? clamp(+r.k, 0, 1) : 1));
// '이미 오름' 규칙 (🏔 이 이끈 안 사기 → 🪝 대기): 차트 꼭대기 숫자 '이상' · 1시간 꼭대기+RSI
const isExt = r => !!r && ((!r.and && r.op === '>=' && EXT.includes(r.metric)) || r.id === 'pos_rsiHot');
// 검사원이 보는 표: 자기 숫자 칸만 (나머지는 아예 없음 → 다른 숫자 규칙은 검산에서 'offlist')
export const ownTable = (insp, table) => Object.fromEntries(insp.keys.filter(k => table && k in table).map(k => [k, table[k]]));
export function inspectOne(insp, table, cal) {
  const own = ownTable(insp, table), fired = [];
  for (const r of cal?.rules || []) {
    if (ownerOf(r) !== insp.id) continue;
    const c = verifyClaim(r, own);
    if (c.ok === 'ok') fired.push({ id: r.id, s: ruleStr(r), rule: r, v: c.v, v2: c.v2 });
  }
  fired.sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const S = Math.min(INSP.sMax, fired.reduce((t, f, i) => t + f.s * INSP.decay ** i, 0));
  return { id: insp.id, S: r3(S), fired, own };
}
const wOf = (W, id) => { const w = +W?.[id]; return fin(w) ? clamp(w, 0, INSP.wMax) : 1; };
// 검사 + 판정 (순수): table = numTable · cal = 🧮 고정 규칙 · W = { go, room, top, fake } 무게 (없으면 1) → null (규칙 없음) | { v, P, C, f, i, by }
export function inspect(table, cal, W = {}) {
  if (!cal || !Array.isArray(cal.rules)) return null;
  const by = INSPECTORS.map(x => ({ ...inspectOne(x, table, cal), side: x.side, w: wOf(W, x.id) }));
  const sum = side => by.filter(b => b.side === side).reduce((t, b) => t + b.w * b.S, 0);
  const P = r2(sum('pro')), C = r2(sum('con')), tmp = !!cal.tmp;
  let v = 'B';
  if (C - P >= (tmp ? INSP.gapTmp : INSP.gap) - 1e-9 && C > 0) {
    const lead = by.filter(b => b.side === 'con').sort((a, b) => b.w * b.S - a.w * a.S)[0];
    v = !tmp && lead.id === 'top' && isExt(lead.fired[0]?.rule) ? 'W' : 'N';
  }
  const all = by.flatMap(b => b.fired).sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { v, P, C, f: all.slice(0, INSP.fTop).map(x => x.id), i: by.filter(b => b.fired.length).map(b => INSP_BY[b.id].code).join(''), by };
}

// ── ③ 무게 · ⑤ 증명 (순수) ──────────────────────────────────────────────────
// 문턱 위 · 채점된(xr) · 다인 감사 기록(ip · pv ≥ 1) TEAM 줄 → 같은 코인 60분 안 재회의는 첫 번만 · w = −2~+2.5% 로 자른 xr
export function ipRows(list = [], filt = null, scored = true) {
  const rows = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !p.ip || !((p.ip.pv ?? 0) >= 1) || p.expired || !fin(p.total) || nbOf(p) == null || p.total < nbOf(p)) continue; // 📏 문턱 위 = 기본 문턱(needBase) 위 (🧮 nbOf · 회의실 매수 ip.a 는 실제 기준을 넘은 줄에만 있음)
    if (scored && !fin(p.xr)) continue;
    const t = Date.parse(p.at); if (!fin(t) || (filt && !filt(p))) continue;
    rows.push({ t, m: p.market, p, y: fin(p.xr) ? p.xr : null, w: fin(p.xr) ? clamp(p.xr, REPLAY.lo, REPLAY.hi) : null });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin);
}
// 검사원마다 '말했을 때 − 안 말했을 때' (쪽 부호 곱한 결과) 를 한국 날짜 칸별로 → m · se · B → 줄인 m̃ → 무게
export function inspWeights(list = preds(), filt = null) {
  const rows = ipRows(list, filt), out = {};
  for (const x of INSPECTORS) {
    const sg = x.side === 'pro' ? 1 : -1, days = new Map();
    let nF = 0;
    for (const r of rows) {
      const on = String(r.p.ip.i || '').includes(x.code), d = kstDay(r.t), o = days.get(d) || { a: [], b: [] };
      (on ? o.a : o.b).push(sg * r.w); days.set(d, o); if (on) nF++;
    }
    const dc = [...days.values()].filter(o => o.a.length && o.b.length).map(o => mean(o.a) - mean(o.b));
    const B = dc.length, m = B ? mean(dc) : 0, mt = B >= INSP.wMinB ? m * B / (B + INSP.shrink) : 0;
    out[x.id] = { w: r2(clamp(1 + mt / INSP.wDen, 0, INSP.wMax)), m: r3(m), mt: r3(mt), se: B >= 2 ? r3(sd(dc) / Math.sqrt(B)) : null, B, n: rows.length, nF, rate: rows.length ? Math.round(nF / rows.length * 100) : null };
  }
  return out;
}
export const wOnly = W => Object.fromEntries(INSPECTORS.map(x => [x.id, W?.[x.id]?.w ?? 1]));

export { tTail, tCrit }; // (🧮 numbers.js 로 옮김 · 🗣 성적도 같이 씀)
// krw: 1%p ≈ 원 (같은 모드 최근 거래가 모자랄 때 · 예전 실거래 평균 크기 약 4.6만원)
export const PROOF = { minN: 20, minDays: 8, p: 0.01, looks: 2, krw: 459, revDays: 14, revT: -1, revB: 3 };
// 회의실이 사기로 함 = 기록 때 남긴 표시 ip.a (승우 매수 + 확신이 매수 직전 기준 이상 · 맛보기 폭 포함) — 확신이 모자라 어차피 안 살 승우 매수는 아님
export const roomBuy = p => p?.ip?.a === 1;
//  🔧 v226.19 검사: 증명된 🪝 대기는 실전에서 눌림 대기로 가므로 증명에도 거부로 안 셈 (wb 는 기록만) · 🌫 회색 ×0.5 로 산 '안 사기'(gh)도 거부 아님
export const isVeto = p => p?.ip?.v === 'N' && p.ip.gh !== 1;
// 증명 묶음: 이 버전(pv) · 회의실 매수 · 채점된 문턱 위 → 다인 거부(isVeto) · '사기'(B) = 통과 · 🪝 대기(W)는 어느 쪽에도 안 넣음
export function roomRows(list = [], pv = null, filt = null) {
  return ipRows(list, p => (pv == null || p.ip.pv === pv) && roomBuy(p) && (isVeto(p) || p.ip.v === 'B') && (!filt || filt(p)));
}
// 거부 묶음 (안 사기)
export const vetoRows = (list = [], pv = null, filt = null) => roomRows(list, pv, filt).filter(r => isVeto(r.p));
// 날짜 칸 값들 → 평균 · t (칸 2개부터 · 흩어짐 0 이면 ±99)
function dayT(ds) {
  const B = ds.length, m = B ? mean(ds) : null, se = B >= 2 ? sd(ds) / Math.sqrt(B) : null;
  const t = m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0;
  return { B, m, t };
}
// 거부권 성적 (순수): rows = roomRows (거부 N · 통과 B) · 값 = −xr (자른 것) · krw: 1%p 원
//  실력 = 날짜별 (거부 평균 − 통과 평균) [두 쪽이 다 있는 날만] → day · t · 기준 crit(한쪽 p 0.01 · 자유도 날짜−1) · 날짜 순 앞·뒤 절반 h1·h2 · 안 자른 값 차이 raw
//  크기 = 거부한 것의 아낀 몫 평균 mean (안 자른 값 rawS) · 날짜별 lvDay·lvT (되돌리기용)
export function proofStats(rows = [], krw = PROOF.krw) {
  const V = rows.filter(r => isVeto(r.p)), P = rows.filter(r => r.p?.ip?.v === 'B'), days = new Map();
  for (const r of [...V, ...P]) { const d = kstDay(r.t), o = days.get(d) || { v: [], b: [] }; (isVeto(r.p) ? o.v : o.b).push(-r.w); days.set(d, o); }
  const ks = [...days.keys()].sort(), both = ks.filter(d => days.get(d).v.length && days.get(d).b.length);
  const c = dayT(both.map(d => mean(days.get(d).v) - mean(days.get(d).b))), lv = dayT(ks.filter(d => days.get(d).v.length).map(d => mean(days.get(d).v)));
  const crit = c.B >= 2 ? tCrit(PROOF.p, c.B - 1) : null, h = Math.floor(c.B / 2);
  const half = part => (part.length ? mean(part.map(d => mean(days.get(d).v) - mean(days.get(d).b))) : null);
  const h1 = c.B >= 2 ? half(both.slice(0, h)) : null, h2 = c.B >= 2 ? half(both.slice(h)) : null;
  const avg = (a, k) => (a.length ? mean(a.map(r => -r[k])) : null), save = avg(V, 'w'), pass = avg(P, 'w'), rawS = avg(V, 'y');
  const raw = V.length && P.length ? rawS - avg(P, 'y') : null, k = fin(+krw) && krw > 0 ? +krw : PROOF.krw;
  const ok = V.length >= PROOF.minN && c.B >= PROOF.minDays && c.t != null && crit != null && c.t >= crit && h1 > 0 && h2 > 0 && raw > 0 && save > 0 && rawS > 0;
  return { n: V.length, nP: P.length, B: c.B, day: r3(c.m), t: r2(c.t), crit, h1: r3(h1), h2: r3(h2), raw: r3(raw), mean: r3(save), pass: r3(pass), rawS: r3(rawS), krw: save == null ? null : Math.round(save * k), lvB: lv.B, lvDay: r3(lv.m), lvT: r2(lv.t), ok };
}
// 되돌리기: 실전(since 뒤) 최근 14 한국 날짜 → 실력(막은 것 − 통과시킨 것)이 날짜 칸 3개↑ · 평균 < 0 · t ≤ −1 이거나, 크기(막은 것 아낀 몫)가 같은 기준으로 손해
export function revertStats(list, st, now = Date.now()) {
  const from = kstDay(now - (PROOF.revDays - 1) * 86400e3);
  const s = proofStats(roomRows(list, st?.pv, p => Date.parse(p.at) >= (st?.since ?? 0) && kstDay(Date.parse(p.at)) >= from));
  const skillBad = s.B >= PROOF.revB && s.day < 0 && s.t != null && s.t <= PROOF.revT, sizeBad = s.lvB >= PROOF.revB && s.lvDay < 0 && s.lvT != null && s.lvT <= PROOF.revT;
  return { ...s, skillBad, sizeBad, bad: skillBad || sizeBad };
}
// 1%p ≈ 원: 같은 모드 최근 거래 30건의 (손익 ÷ 수익률) 중앙값 · 5건 안 되면 PROOF.krw
export function krwPerPct(cfg = {}, ts = null) {
  try {
    const mode = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'hand' ? 'hand' : 'dry';
    const v = (ts || trades()).filter(t => t && (t.mode || 'dry') === mode && fin(t.pnl) && fin(t.pct) && Math.abs(t.pct) >= 0.1).slice(-30).map(t => t.pnl / t.pct).filter(x => x > 0).sort((a, b) => a - b);
    return v.length >= 5 ? Math.round(v[Math.floor(v.length / 2)]) : PROOF.krw;
  } catch { return PROOF.krw; }
}

// ── 상태 (폰 저장 'inspPanel' · 작은 객체 하나 · 백업에 들어감) ────────────────
//  { pv, calPv, at, w: {go,room,top,fake}, mode: 'shadow'|'live', since, looks, day(마지막 하루 확인 한국 날짜), last(그때 숫자), rev(마지막 되돌림), hist: [최근 12개] }
export const INSP_KEY = 'inspPanel';
const HIST = 12;
export const inspState = () => { try { const s = load(INSP_KEY, null); return s && typeof s === 'object' && fin(s.pv) ? s : null; } catch { return null; } };
const lazy = l => { let v, done = false; return () => (done ? v : (done = true, v = typeof l === 'function' ? l() : l)); };
const histAdd = (st, e) => { st.hist = [e, ...(Array.isArray(st.hist) ? st.hist : [])].slice(0, HIST); };
// 새 버전: 무게를 지금까지 기록으로 새로 (그 전 버전들의 기록 · 처음엔 모두 1) · 그림자부터 · 연속 통과 0
function newPv(prev, cal, list, now, k, why) {
  let W = {};
  try { W = wOnly(inspWeights(list())); } catch { W = wOnly({}); }
  const st = { pv: (prev?.pv || 0) + 1, calPv: cal.pv, at: now, w: W, mode: 'shadow', since: null, looks: 0, day: kstDay(now), last: null, rev: k === 'revert' ? now : prev?.rev ?? null, hist: prev?.hist || [] };
  histAdd(st, { at: now, k, pv: st.pv, why });
  return st;
}
// 지금 🧮 규칙과 맞춤: 규칙이 처음 생기거나 바뀌었으면 새 버전 (그림자부터) · 규칙이 없으면 null (검사원 조용) · list: 배열 또는 함수(필요할 때만 읽음)
export function inspSync(cal = loadCal(), list = preds, now = Date.now()) {
  if (!cal) return null;
  const st = inspState();
  if (st && st.calPv === cal.pv) return st;
  const nx = newPv(st, cal, lazy(list), now, st ? 'recal' : 'new', st ? `🧮 규칙이 바뀜 (v${st.calPv} → v${cal.pv}) → 그림자부터 다시 증명` : `🧮 규칙 ${cal.rules.length}개로 시작 (그림자)`);
  save(INSP_KEY, nx);
  return nx;
}
// 하루 한 번 (한국 날짜가 바뀐 뒤 첫 회의): 그림자면 증명 확인(2번 연속 통과 → 실전) · 실전이면 되돌리기 확인 · ⚙ 끔이면 안 함
export function inspDaily(cfg = {}, list = preds, now = Date.now(), cal = loadCal()) {
  if (cfg?.inspectPanel === 'off') return null;
  const L = lazy(list);
  let st = inspSync(cal, L, now);
  if (!st) return null;
  const today = kstDay(now);
  if (st.day === today) return st;
  st = { ...st, day: today };
  if (st.mode === 'live') {
    const rv = revertStats(L(), st, now);
    st.last = { n: rv.n, B: rv.B, day: rv.day, t: rv.t, lvDay: rv.lvDay, lvT: rv.lvT, at: now, rev: 1 };
    if (rv.bad) st = newPv(st, cal, L, now, 'revert', rv.skillBad ? `실전 최근 ${PROOF.revDays}일: 거부한 거래가 통과시킨 거래보다 날짜 평균 ${-rv.day}%p 나았음 (t ${rv.t}) → 그림자로 되돌림 (새 버전으로 다시 증명)` : `실전 최근 ${PROOF.revDays}일: 거부한 ${rv.n}건을 샀으면 날짜 평균 ${-rv.lvDay}%p 벌었음 (t ${rv.lvT}) → 그림자로 되돌림 (새 버전으로 다시 증명)`);
  } else {
    const g = proofStats(roomRows(L(), st.pv));
    st.looks = g.ok ? (st.looks || 0) + 1 : 0;
    st.last = { n: g.n, B: g.B, day: g.day, mean: g.mean, t: g.t, crit: g.crit, ok: g.ok, at: now };
    if (st.looks >= PROOF.looks) { st.mode = 'live'; st.since = now; histAdd(st, { at: now, k: 'live', pv: st.pv, why: `증명됨: 거부 ${g.n}건 · 비교한 날 ${g.B}일 · 거부한 거래가 통과시킨 거래보다 날짜 평균 ${g.day}%p 나쁨 (t ${g.t} ≥ ${g.crit}) · 거부한 거래 평균 손해 · 앞뒤 절반 + · ${PROOF.looks}번 연속 → 실전 거부권` }); }
  }
  save(INSP_KEY, st);
  return st;
}
// 🔍 다시 맞추기 (카드 버튼): 🧮 규칙을 지금 기록으로 다시 (모자라면 그대로) + 무게 새로 → 새 버전 · 그림자부터 다시 증명
export function inspRecal(list = preds(), now = Date.now()) {
  if (calRO()) return { ok: false, msg: '☁️ 서버 모드: 다시 맞추기는 서버 안의 앱이 해요 (이 폰은 보기만).' }; // ☁️ v228.10
  let made = null;
  try { made = recalibrate(list, now); } catch { made = null; }
  const cal = made || loadCal();
  if (!cal) return { ok: false, msg: '🧮 규칙이 아직 없어 그대로예요 (기록 모으는 중).' };
  const st = newPv(inspState(), cal, () => list, now, 'recal', made ? `다시 맞추기: 🧮 규칙 ${cal.rules.length}개 (v${cal.pv} · 반으로 나눠 확인 통과 ${cal.ho?.pass ?? cal.rules.length}개) + 무게 새로` : '다시 맞추기: 무게만 새로 (🧮 규칙은 기록이 모자라 그대로)');
  save(INSP_KEY, st);
  return { ok: true, st, msg: `✓ 새 버전 v${st.pv}: 그림자부터 다시 증명해요.${made ? ` 🧮 ${calMsg(made)}` : ''}` };
}
// 🔧 v226.36 회의 때 🧮 자동 다시 맞추기 고비 확인 (30분에 한 번만 · 할 일 없으면 저장값만 읽음) → 새로 맞춘 규칙 | null
//  새 규칙은 버전(pv)이 바뀌어 inspSync 가 새 다인 버전을 그림자부터 시작 (증명 전 실전 아님 · 도현 빼기 거부권은 예전처럼)
export const AUTO_EVERY = 30 * 60e3;
let autoAt = -Infinity;
export const autoTickReset = () => { autoAt = -Infinity; };
export function autoTickMaybe(list = preds, now = Date.now()) {
  if (now - autoAt < AUTO_EVERY && now >= autoAt) return null;
  autoAt = now;
  return numAutoTick(typeof list === 'function' ? list() : list, now).cal;
}
// 실전으로 쓸 수 있나 (⚙ 자동 · ⚡스캘핑)
export const inspLive = cfg => (cfg?.inspectPanel ?? 'auto') === 'auto' && isScalp(cfg || {});
// 🧑‍⚖️ v191 도현 빼기(⚙ zenOff 켬)면 증명 전 다인도 회의에서 거름 (🔧 v192 ⚙ 다인 그림자·끔이면 다인 단계만 건너뜀 · 도현은 안 부름)
export const zoVeto = cfg => cfg?.zenOff !== false && (cfg?.inspectPanel ?? 'auto') === 'auto';

// 점수판 한 줄 검사: 규칙·상태가 없으면 null · 있으면 { ip (기록용 작은 것), r (자세한 것: 화면·말풍선용) }
export function inspRow(table, cal, st) {
  if (!cal || !st || st.calPv !== cal.pv) return null;
  const r = inspect(table, cal, st.w);
  if (!r) return null;
  return { ip: { v: r.v, P: r.P, C: r.C, pv: st.pv, ...(r.f.length ? { f: r.f } : {}), ...(r.i ? { i: r.i } : {}), ...(cal.tmp ? { tmp: 1, pr: priorHits(table), ...priorDecide(table, cal, st.w, r.v) } : {}) }, r };
}
// 📏 v226.19 검사: 미리 정한 규칙이 이 판정을 '정했나' (규칙 하나씩 채점은 이것만 셈)
//  pd: '안 사기'인데 그 규칙(같은 id 전부)을 빼면 통과 · po: '사기'인데 꺼 둔 규칙을 다시 넣으면 막음
export function priorDecide(table, cal, W, v) {
  const pd = [], po = [];
  try {
    if (v === 'N') for (const id of PRIOR_IDS) { if (!cal.rules.some(r => r.id === id)) continue; const x = inspect(table, { ...cal, rules: cal.rules.filter(r => r.id !== id) }, W); if (x && x.v !== 'N') pd.push(id); }
    if (v === 'B') for (const id of cal.off || []) { const pr0 = PRIOR.find(r => r.id === id); if (!pr0) continue; const x = inspect(table, { ...cal, rules: [...cal.rules, pr0] }, W); if (x?.v === 'N') po.push(id); }
  } catch { /* 기록만 */ }
  return { ...(pd.length ? { pd } : {}), ...(po.length ? { po } : {}) };
}

// ── 🔧 v192.1 🧮 임시 규칙 (도현 빼기 회의에서 정식 규칙 전에도 다인이 일함) ───────────────
//  정식 🧮 규칙(numCal · 문턱 위 CAL.needN 90건 · 약 4~5일 · v226.23 전엔 150건)이 없을 때만 · 저장 안 함 (회의마다 지금 기록으로) · 정식 규칙이 생기면 저절로 그쪽을 씀
//  ① 기록 30건↑: 정식과 같은 맞추기 · 구간·규칙 n 만 낮춤 (20건) · |t| 3 · 안 자른 값·앞뒤 절반 같은 방향은 그대로
//     기록이 적으면 우연 규칙이 잘 생겨서 세기를 기록 수만큼만 믿음 (k = 문턱 위 n / CAL.needN(90) · 최대 0.45 → 기록 규칙 하나만으로는 못 막음 (차이 0.5))
//     (아무 관계 없는 기록으로 재 보니 |t| 2.5 · 구간 12건이면 우연 규칙 하나가 후보 절반 가까이를 막는 일이 잦았음)
//  ② 미리 정한 '뻔한 위험' 규칙 (안 사기 쪽만 · 기록과 상관없이 늘 있음): 호가 차이 넓음 · 거래대금 바닥 · RSI·15분 과열 추격 · BTC 15분 급락 · 김프 과열 → 하나만 맞아도 안 사기 (세기 0.6)
//     ATR 3.5배↑ 는 급등 후보에 흔해서 혼자서는 못 막음 (세기 0.3 · 다른 위험과 같이 맞을 때만)
//     기록 규칙이 같은 칸을 반대쪽(사기)으로 맞추면 그 기록 규칙은 버림 (정식 규칙 전에는 뻔한 위험을 못 뒤집음)
//  표시 pv 0 · tmp 1 → 무게(1)·증명·되돌리기·확실(승우 한도 통과)에 안 섞임 (ipRows 는 pv ≥ 1 만) · 판정은 더 엄격 (INSP.gapTmp · 🪝 대기 없음)
export const PROV = { needN: 30, minBin: 20, minN: 20, minT: 3, kData: 0.45, kPrior: 0.6, kAtr: 0.3 };
const pr = (metric, op, thr, k = PROV.kPrior) => Object.freeze({ id: `${metric}_${op === '>=' ? 'hi' : 'lo'}`, metric, op, thr, side: 'con', contrast: -0.5, t: -3, n: 0, k, prior: 1 });
export const PRIOR = Object.freeze([
  pr('spread', '>=', 0.5), // 호가 차이 0.5%↑ (사고팔 때 그만큼 잃음)
  pr('valX', '<=', 0.4), // 5분 거래대금이 평소의 0.4배↓ (돈이 안 들어옴)
  pr('rsi', '>=', 82), // 5분봉 RSI 82↑ (과열)
  pr('atrMove', '>=', 3.5, PROV.kAtr), // 15분 움직임이 ATR 3.5배↑ (급등 추격 · 혼자서는 못 막음)
  pr('r15', '>=', 6), // 15분 6%↑ (꼭대기 추격)
  pr('btc15', '<=', -1), // BTC 15분 −1%↓ (시장 급락)
  pr('kpm', '>=', 5), // 김프가 시장 가운데보다 5%p↑ (과열)
].filter(r => CAT[r.metric]));
// 📏 v226.19 미리 정한 규칙 중 지금 숫자에서 맞은 것 (꺼진 규칙도 · 규칙 하나씩 채점용 ip.pr)
export const priorHits = table => { try { return PRIOR.filter(r => verifyClaim(r, table || {}).ok === 'ok').map(r => r.id); } catch { return []; } };
export const PRIOR_IDS = PRIOR.map(r => r.id);
const frz = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) frz(v); } return o; };
let provMemo = { key: '', cal: null };
// 🔧 v228.10 noData: 반으로 나눠 확인을 거친(ho) 0개 규칙 · CAL.oldN(150)건 이상에 맞춘 0개 규칙이면 기록 규칙 없이 미리 정한 규칙만
//  (확인이 방금 버린 우연 규칙을 한 번에 맞추기로 되살려 안 사기로 막지 않게 · 기록이 바뀔 때마다 다시 맞춰 데이터를 여러 번 보는 일도 없음)
export function provCal(list = [], now = Date.now(), nAbove = null, off = null, noData = false) {
  const offK = off?.size ? [...off].sort().join(',') : '', key = `${list?.length || 0}|${list?.at?.(-1)?.at || ''}|${nAbove ?? ''}|${offK}|${noData ? 1 : 0}`; // 📏 v226.19 off: 꺼진 미리 정한 규칙 id
  if (provMemo.key === key && provMemo.cal) return provMemo.cal;
  let n = fin(nAbove) ? nAbove : 0, data = [];
  try {
    const st = replayStats(list, { now, minBin: PROV.minBin, below: false, allMetrics: false });
    n = st.nAbove;
    const k = r3(clamp(n / CAL.needN, 0, PROV.kData));
    if (n >= PROV.needN && !noData) data = calibrate(st, { now, pv: 0, minN: PROV.minN, minT: PROV.minT }).rules.filter(r => ownerOf(r)).map(r => ({ ...r, k }));
  } catch { data = []; }
  const pid = new Map(PRIOR.map(r => [r.id, r]));
  data = data.filter(r => !pid.has(r.id) || (pid.get(r.id).side === r.side && ruleStr(r) > ruleStr(pid.get(r.id)))); // 뻔한 위험 칸: 반대로 맞춘 기록 규칙은 버림 · 같은 쪽이면 더 센 것 하나
  if (off?.size) data = data.filter(r => !off.has(r.id)); // 📏 v226.19 검사: 끈 규칙은 같은 id 의 기록 규칙도 뺌 (끄기가 헛돌지 않게)
  const ids = new Set(data.map(r => r.id));
  const cal = frz({ pv: 0, tmp: 1, at: now, nAbove: n, nData: data.length, ...(noData ? { noData: 1 } : {}), rules: [...data, ...PRIOR.filter(r => !ids.has(r.id) && !off?.has?.(r.id))], ...(offK ? { off: offK.split(',') } : {}) });
  provMemo = { key, cal };
  return cal;
}
export const provReset = () => { provMemo = { key: '', cal: null }; };
const PROV_ST = Object.freeze({ pv: 0, calPv: 0, w: Object.freeze({}), mode: 'shadow', tmp: 1 });
// 다인이 못 볼 때 짧은 이유 (콘솔 한 줄 70자 안)
const errKo = e => `검사 오류: ${String(e?.message || e || '?').slice(0, 14)}`;
// 말풍선 주장: 쪽 규칙 중 센 것 2개 "뜻 기준 (지금 값)"
const unit = k => CAT[k]?.unit || '';
export function claimKo(r, side = 'con', n = 2) {
  const fs = (r?.by || []).filter(b => b.side === side).flatMap(b => b.fired).sort((a, b) => b.s - a.s).slice(0, n);
  return fs.map(f => `${ruleKo(f.rule)} (지금 ${f.v}${unit(f.rule.metric)}${f.rule.and && f.v2 != null ? ` · ${f.v2}${unit(f.rule.and.metric)}` : ''})`).join(' · ');
}

// ── 회의 하나의 감사 묶음 (v168) ──────────────────────────────────────────────
//  회의 중 감사(inspPre · 승우 결재 전)와 기록(inspPrep)이 코인마다 '같은 판정 객체'를 씀 (회의에서 말한 판정 = 기록 = 매수 때 거부권)
//  같은 snap(회의 자료)일 때만 이어 씀 · 기록 단계가 한 번 쓰고 버림 · 실패하면 null (예전처럼 기록 때 새로 검사)
//  🔧 v192.1 prov: 도현 빼기 회의(inspPre o.zo)면 정식 규칙이 없을 때 🧮 임시 규칙으로 (why.why: 못 볼 때 이유 · 콘솔 한 줄용)
function meetBuild(self, snap, now, reOf, prov = false, why = {}) {
  if (self.cfg?.inspectPanel === 'off') { why.why = '⚙ 다인 끔'; return null; }
  const L = lazy(preds);
  let cal = loadCal(), nA = null;
  if (cal) { try { cal = autoTickMaybe(L, now) || cal; } catch { /* 🔧 v226.36 고비 확인 실패 → 저장된 규칙 그대로 */ } }
  if (!cal && prov) { try { const c = numCalNow(L(), now); cal = c.cal; nA = c.nAbove; } catch (e) { why.why = errKo(e); } } // 문턱 위 CAL.needN(90)건이 됐으면 정식 규칙을 지금 만듦 (임시 규칙을 저절로 대신함)
  let zero = false, noData = false;
  if (prov && provZero(cal)) { nA ??= cal.nAbove ?? null; noData = !!cal.ho || (fin(cal.nAbove) && cal.nAbove >= CAL.oldN); cal = null; zero = true; } // 🔧 v226.23 고침 1 · 🔧 v226.36: 정식 규칙이 0개면 (몇 건에 맞췄든 · 자동 고비든 버튼이든) 도현 빼기 회의는 🧮 임시 규칙 그대로 (저장된 규칙은 안 건드림)
  let st = cal ? inspDaily(self.cfg, L, now, cal) : null;
  if (!st || !cal || st.calPv !== cal.pv) {
    if (cal || !prov) { why.why ||= cal ? '검사 준비 실패' : `🧮 규칙 ${nA ?? '?'}/${CAL.needN} 쌓는 중`; return null; }
    let off = null; try { off = inspRuleTick(self, L, now); } catch { off = null; } // 📏 v226.19 규칙 하나씩 채점 (하루 한 번 · ⚙ 자동이면 이긴 후보 막는 규칙만 끔)
    try { cal = provCal(L(), now, nA, off, noData); } catch (e) { why.why = errKo(e); return null; }
    if (!cal?.rules?.length) { why.why = zero ? '🧮 정식 규칙 0개 · 임시 규칙 없음' : `🧮 규칙 ${nA ?? '?'}/${CAL.needN} 쌓는 중`; return null; }
    st = PROV_ST;
  }
  try { inspGrayTick(self, L, now); } catch { /* 🌫 v226.19 기록만 */ }
  const re = typeof reOf === 'function' ? reOf : m => self.reOf?.(m);
  const memo = new Map();
  const of = (b, re2 = null) => { // re2: 기록 단계의 '판 지 몇 분' (회의 중 감사가 안 본 코인만 · 본 코인은 그때 판정 그대로)
    if (!b?.market) return null;
    if (memo.has(b.market)) return memo.get(b.market);
    let x = null;
    try {
      const pick = snap?.picks?.find(p => p.market === b.market);
      if (pick) {
        let btc15 = b.rk?.btc ?? null; if (btc15 == null) try { btc15 = self.btc15?.() ?? null; } catch { btc15 = null; }
        let reMin = null; try { reMin = (typeof re2 === 'function' ? re2 : re)(b.market)?.re ?? null; } catch { reMin = null; }
        const t = numTable(pick, { parts: b.parts || {}, btc15, btcK: snap?.market?.btcKimchi ?? null, reMin });
        x = inspRow(t, cal, st); if (x) { x.t = t; x.pick = pick; } // ⛔ v228.16 입뺀 위험 검사용 (숫자표 · 후보)
      }
    } catch (e) { x = null; out.err = errKo(e); }
    memo.set(b.market, x);
    return x;
  };
  const out = { snap, cal, st, of, seen: mk => memo.has(mk), ...(cal.tmp ? { tmp: 1, ...(zero ? { zero: 1 } : {}) } : {}) };
  return out;
}
// 📏 v226.19 규칙 하나씩 채점 (하루 한 번) → 꺼진 규칙 id Set · 바뀐 규칙은 말풍선 한 줄
const ruleName = id => { const r = PRIOR.find(x => x.id === id); return r ? ruleKo(r) : id; };
function inspRuleTick(self, L, now) {
  const md = ydMode(self.cfg, 'inspRule');
  if (md === 'off') return null;
  const { ch } = ruleDaily(self.cfg, L(), PRIOR_IDS, now);
  for (const c of ch || []) { try { self.ui?.say?.('INSP', c.k === 'off' ? `📏 다인 규칙 '${ruleName(c.id)}' 끔: 이 규칙이 막은 후보를 샀다면 ${c.s.n}건 날짜 평균 +${c.s.mean}% (t ${c.s.t}) → 이긴 후보를 막음` : c.k === 'on' ? `📏 다인 규칙 '${ruleName(c.id)}' 다시 켬 (막은 후보 성적이 더는 + 가 아님)` : `📏 다인 규칙 '${ruleName(c.id)}'은 이긴 후보를 막는 것 같아요 (${c.s.n}건 평균 +${c.s.mean}% · t ${c.s.t}) · ⚙ 그림자라 그대로 둠`); } catch { /* 말만 */ } }
  return ruleOffIds(self.cfg);
}
// 🌫 v226.19 회색 구간 ×0.5 하루 확인 (증명되면 켬 · 켠 뒤 평균 ≤ 0 이면 끔)
function inspGrayTick(self, L, now) {
  if (ydMode(self.cfg, 'inspGray') === 'off') return;
  const { ch } = grayDaily(self.cfg, L(), INSP.gap, INSP.gapTmp, now);
  for (const c of ch || []) { try { const ko = c.k === 'b' ? '막힘 쪽(문턱 바로 위 ×0.5로 삼)' : '통과 쪽(문턱 바로 아래 ×0.5)'; self.ui?.say?.('INSP', c.c === 'on' ? `🌫 다인 회색 ${ko} 증명됨 (${c.s.n}건 · 날짜 평균 +${c.s.mean}%p · t ${c.s.t}) → 실전` : `🌫 다인 회색 ${ko} 끔 (켠 뒤 성적이 + 가 아님)`); } catch { /* 말만 */ } }
}
// 🎲 표본 감사: 승우 결재 전에 거른 후보 4개 중 1개는 승우를 그대로 불러 판단만 기록 (절대 안 삼)
//  회의 시각(snap.at)·코인으로 정함 (같은 회의·코인이면 늘 같은 답 · 결과·점수와 무관 → 표본이 치우치지 않음)
export const AUDIT = { every: 4 };
export function auditPick(at, market) {
  let h = 0x811c9dc5;
  for (const ch of `${at ?? ''}|${market ?? ''}`) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h % AUDIT.every === 0;
}
// 다인 말 한 줄: 검사원 4명 표 (무게 × 세기) → 판정
const voteKo = r => INSPECTORS.map(x => { const b = (r?.by || []).find(y => y.id === x.id); const v = b ? rnd(b.w * b.S, 2) : 0; return v > 0 ? `${x.ico} ${x.side === 'pro' ? '사기' : '안 사기'} ${v}` : `${x.ico} —`; }).join(' · ');
const VERD = { B: '통과', N: '안 사기', W: '🪝 대기' };

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 회의·매매로 안 던짐 ──
export const methods = {
  // 🔍 감사관 다인 · 회의 중 감사 (judge 가 ctx.insp 로 부름: 리스크 팀 다음 · 승우 결재 전 · 코드 0원)
  //  o: { px 지금 가격, stop 성안 손절가 } (🪝 대기 깊이를 승우에게 알려 줄 때만)
  //     done: '도현 관망' 처럼 회의가 이 후보에서 이미 멈춤 (승우를 안 부름 → 표본 감사·승우 한 줄 없음 · 말·기록만 · 실전이면 대기 작전·맛보기 안 함)
  //  돌려줌: null (⚙ 끔 · 🧮 규칙 전 · 검사 못 함 → 조용 · 예전 그대로) | { ip, r, live, act, audit, line, aceLine, note }
  //   line: 판정·그림자/실전 표시를 맨 앞에, 검사원 4표는 뒤에 (말풍선 64자·콘솔 70자로 잘려도 판정과 '그림자'는 남게)
  //   live = 매수 직전 거부권(inspVeto)과 같은 조건: ⚙ 자동 · ⚡스캘핑 · 증명된(실전) 같은 버전 → 아니면 그림자 (말만 하고 아무 AI에도 안 보임)
  //   act = 'B' 통과 · 'W' 🪝 대기 (canWait 일 때만) · 'N' 안 사기 (🪝 대기를 못 걸면 매수 직전처럼 안 사기)
  //   audit = 🎲 표본 감사 (act N 일 때 승우를 기록용으로만 부름) · aceLine = 승우 지시문(user)에 붙일 한 줄 (live 이고 B·W 일 때만)
  inspPre(b, snap, o = {}, now = Date.now()) {
    try {
      // 🔧 v192.1 도현 빼기(o.zo)면 못 볼 때 null 대신 { none, why } (agents 가 콘솔 한 줄에 정확한 이유)
      const no = why => (o?.zo ? { none: 1, why } : null);
      if (this.cfg?.inspectPanel === 'off') return no('⚙ 다인 끔');
      if (!b?.market) return no('후보 없음');
      let m = this.inspM;
      if (!m || m.snap !== snap || (m.none && o?.zo && !m.zo)) { let ro = null; try { ro = this.reMemo?.(now) ?? null; } catch { ro = null; } const w = {}; m = meetBuild(this, snap, now, ro, !!o?.zo, w) || { snap, none: 1, why: w.why, ...(o?.zo ? { zo: 1 } : {}), of: () => null }; this.inspM = m; }
      const x = m.of(b);
      if (!x) return no(m.why || m.err || '이 후보 숫자 없음');
      const tmp = !!m.tmp, tmpKo = tmp ? (m.zero ? ` · 🧮 임시 규칙(정식 규칙 0개 · 기록 ${m.cal?.nAbove ?? 0}건)` : ` · 🧮 임시 규칙(기록 ${m.cal?.nAbove ?? 0}/${CAL.needN})`) : '';
      const ip = x.ip, st = inspState();
      const live = !ip.tmp && inspLive(this.cfg) && !!st && st.mode === 'live' && st.pv === ip.pv; // 🧮 임시 규칙은 절대 실전 아님
      let canWait = false; try { canWait = !!((this.autoOn || this.scalpAuto) && isScalp(this.cfg) && !this.heldOf?.(b.market) && this.cfg.mode !== 'hand'); } catch { canWait = false; }
      // 🌫 v226.19 회색 구간 ×0.5 (⚙ 자동 + 증명됨만): 문턱 바로 위 '안 사기'도 ×0.5 로 통과 · 문턱 바로 아래 '사기'는 ×0.5
      let half = ''; try { half = grayHalf(this.cfg, ip, INSP.gap, INSP.gapTmp); } catch { half = ''; } // 🔧 검사: 증명된 쪽만 ('p' · 'b' 따로)
      let act = ip.v === 'B' || half === 'b' ? 'B' : ip.v === 'W' && canWait ? 'W' : 'N';
      const done = typeof o?.done === 'string' && o.done ? o.done : '';
      const zoM = !!o?.zo && !done; // 🧑‍⚖️ v191 도현 빼기: 증명 전이라도 거부권 (agents judge) · '사기'가 아니면 다 거름 → 🎲 표본도 그 안에서
      // ⛔ v228.16 입뺀은 형편없는 코인만 (inspterr.js · ⚙ inspTerr): 막는 판정인데 코드가 본 심한 위험이 모자라면 ⚠ 경고로 (회의 계속 · 사면 ×0.5)
      //  회의 하나에서 코인마다 한 번만 정함 (m.terr · 토론 전·승우 전 두 번 불러도 같은 답 · 입뺀 비율 창에도 한 번)
      let tv = null;
      if (!done && (terrOn(this.cfg) || dpInsp(this.cfg, b, now))) { // 🏅 v228.175 ⚙ 입뺀 장치를 꺼도 고득점(3.0↑) 후보는 형편없음만 막음 (dainpass.js)
        try {
          const blk = act === 'N' || (act === 'W' && zoM && !live);
          m.terr ||= new Map();
          tv = m.terr.get(b.market) || null;
          if ((!tv || (blk && !tv.blk)) && (live || zoM || tv)) { // 토론 전엔 안 막다가(🪝 대기) 승우 전에 '안 사기'로 바뀌면 다시 정함
            const fl = blk ? flagsOf(x.t, x.pick, { warn: this.st?.upBlock?.[b.market] > now ? '업비트 유의·거래지원 종료' : this.csWarn?.has?.(b.market) ? '빗썸 유의 종목' : (w => (/종목$/.test(w) ? w : ''))(warnBlock(b.market, now) || '') }) : [];
            const veto = blk && terrible(fl, winRead().tight);
            const w = winPush(`${snap?.at ?? m.t0 ?? (m.t0 = now)}|${b.market}`, veto, this.cfg);
            if (w.flip) { try { this.ui?.say?.('INSP', flipKo(w, this.cfg)); } catch { /* 말만 */ } }
            tv = { blk, veto, fl, dw: blk && !veto };
            m.terr.set(b.market, tv);
          }
          if (tv?.dw && act !== 'B') { act = 'B'; half = 'w'; }
        } catch { tv = null; }
      }
      const flKo = tv?.fl?.length ? tv.fl.map(f => f.ko).join('·') : '';
      // 🔧 v226.19 🎲 표본은 실제로 막는 후보만 (도현 빼기: 안 사기 + 증명 전 🪝 대기 [막은 대기도 증명에 셈] · 증명된 🪝 대기는 눌림 대기로 가니 표본 아님)
      const audit = !done && (zoM ? act === 'N' || (act === 'W' && !live) : live && act === 'N') && auditPick(snap?.at, b.market);
      const name = b.name || snap?.picks?.find(p => p.market === b.market)?.name || b.market;
      const con = claimKo(x.r), pro = claimKo(x.r, 'pro');
      let dd = null;
      if (live && act === 'W' && !done) {
        const sp = o?.px > 0 && o?.stop > 0 && o.stop < o.px ? (1 - o.stop / o.px) * 100 : +b.plan?.sp;
        let f = CHASE.f0; try { f = chaseTune(chaseLog()).f ?? CHASE.f0; } catch { f = CHASE.f0; }
        if (sp > 0) dd = chaseDepth(f, sp);
      }
      const pre = o?.stage === 'pre'; // 🧭 v171 도현 2: 증명되면 토론 전에 감사 (agents judge)
      const mode = zoM ? (act === 'B' ? ' · 📝 토론 → 다인 계획 → 리스크 팀 → 승우로' : audit ? ' · 📝 토론 전에 거름 (🎲 표본 감사: 회의는 끝까지 기록만 · 안 삼)' : ' · 📝 토론 전에 거름 (토론·승우 안 부름)')
        : !live ? ' (그림자: 기록만)'
        : done ? (act === 'B' ? ` · ${done} 후보라 기록만` : ` · ${done} 후보 · 대기 작전·맛보기 안 함`)
        : pre ? (act === 'N' ? (audit ? ' · 토론 전에 거름 (🎲 표본 감사: 회의는 끝까지 기록만 · 안 삼)' : ' · 토론 전에 거름 (토론·승우 안 부름 · AI 0원)') : act === 'W' ? ' · 토론으로 (승우에게 🪝 대기 전함)' : ' · 토론으로')
        : act === 'N' ? (audit ? ' · 승우 결재 전에 거름 (🎲 표본 감사: 승우 판단만 기록 · 안 삼)' : ' · 승우 결재 전에 거름 (승우 안 부름 · AI 0원)')
        : ' · 승우에게 전함';
      const why = live && act === 'N' && ip.v === 'W' ? ' · 🪝 대기를 못 걸어 안 사기' : '';
      const line = half === 'w' ? `⚠ 다인 경고 (막지 않음): ${name} ${con || VERD[ip.v]}${flKo ? ` · 위험 ${flKo}` : ''} → 회의 계속 (사면 ×0.5)${tmpKo} · ${voteKo(x.r)}`
        : `${tv?.veto ? `⛔ 다인 입뺀 (형편없음: ${flKo}) ` : ''}🔍 ${name} 감사 → ${live || zoM ? VERD[act] : VERD[ip.v]}${half && (live || zoM) ? ' (🌫 회색 ×0.5)' : ''}${tmpKo}${mode} · ${voteKo(x.r)}${why}`;
      const warn = half === 'w' ? `⚠ 감사관 다인 경고 (막지는 않음 · 사면 크기 ×0.5): 다인은 '안 사기' · ${con ? `안 사기 쪽 ${con}` : '안 사기 쪽 우세'}${flKo ? ` · 위험 ${flKo}` : ''} — 이 위험을 직접 따져 보세요` : '';
      // '통과'는 막을 이유가 없다는 뜻 (사는 근거가 아님): 아무 검사원도 말 안 했으면 그렇게 적어 승우가 추천으로 읽지 않게
      const quiet = !(ip.P > 0) && !(ip.C > 0);
      const aceLine = warn || (!live || done || act === 'N' ? '' : act === 'B' ? `🔍 감사관 다인: 통과 (사기 ${ip.P} vs 안 사기 ${ip.C}${quiet ? ' · 검사원 넷 다 특이 신호 없음, 사는 근거는 아님' : ''})`
        : `🔍 감사관 다인: 바로 사지 말고 ${dd != null ? `약 ${dd}% ` : '조금 '}아래 🪝 대기 (주장 ${con || '—'})`);
      const note = { summary: line, sections: [{ h: `${name} 감사 (사기 ${ip.P} vs 안 사기 ${ip.C})`, items: [
        ...INSPECTORS.map(i => { const y = (x.r?.by || []).find(z => z.id === i.id); return { t: `${i.ico} ${i.ko} (${i.side === 'pro' ? '사기 쪽' : '안 사기 쪽'})`, sub: y?.fired?.length ? `세기 ${y.S} × 무게 ${y.w}` : '말 안 함', body: y?.fired?.length ? y.fired.slice(0, 2).map(f => ruleKo(f.rule)).join(' · ') : '' }; }),
        { t: tmp ? `🧮 임시 규칙 (${m.zero ? `정식 규칙 0개 · 문턱 위 기록 ${m.cal?.nAbove ?? 0}건` : `정식 규칙 전 · 문턱 위 기록 ${m.cal?.nAbove ?? 0}/${CAL.needN}건`} · 확실한 '안 사기'만 거름 · '확실' 없음)` : `🧮 정식 규칙 v${m.cal?.pv ?? '?'}`, body: '' },
        { t: live ? '✓ 실전 (증명됨)' : zoM ? '🧑‍⚖️ 판정 단계 빼기: 증명 전이라도 거부권 (🎲 4개 중 1개는 승우 판단만 기록 → 증명 자료)' : '👻 그림자 (기록만 · 회의·승우에게 안 알림)', body: [pro && `사기 쪽: ${pro}`, con && `안 사기 쪽: ${con}`].filter(Boolean).join(' / ') },
      ] }] };
      // 🔧 v192 다인 판정 이유 노트 한 줄 (말할 때 agents sayAudit 가 zenoff.js auditPush 로 저장 · 다인을 누르면 최근 10개)
      const rv = v => (fin(+v) ? rnd(+v, 3) : v ?? null);
      const rec = { k: `${snap?.at ?? ''}|${b.market}`, m: b.market, name, v: ip.v, act, P: ip.P, C: ip.C, live: live ? 1 : 0, zo: zoM ? 1 : 0, audit: audit ? 1 : 0, stage: done ? 'done' : pre ? 'pre' : 'post',
        fate: !live && !zoM ? '👻 그림자: 기록만 (회의·승우에게 안 알림)' : mode.replace(/^ · /, '').replace(/^🧑‍⚖️ 판정 단계 빼기: |^📝 /, '') + why,
        by: INSPECTORS.map(i => { const y = (x.r?.by || []).find(z => z.id === i.id); return { id: i.id, ico: i.ico, ko: i.ko, side: i.side, S: y?.S ?? 0, w: y?.w ?? 1, f: (y?.fired || []).slice(0, 3).map(f => ({ t: ruleKo(f.rule), v: rv(f.v), ...(f.v2 != null ? { v2: rv(f.v2) } : {}) })) }; }),
        pro: pro || '', con: con || '', ...(tv?.fl?.length ? { fl: tv.fl.map(f => f.id) } : {}), ...(tv?.dw ? { dw: 1 } : tv?.veto ? { tv: 1 } : {}), ...(tmp ? { tmp: 1, nA: m.cal?.nAbove ?? 0, ...(m.zero ? { z: 1 } : {}) } : { cv: m.cal?.pv ?? null }) };
      return { ip, r: x.r, live, act, audit, line, aceLine, note, rec, ...(half && (live || zoM || half === 'w') ? { half } : {}), ...(warn ? { warn } : {}), ...(tv?.fl?.length ? { fl: tv.fl.map(f => f.id) } : {}) };
    } catch (e) { return o?.zo ? { none: 1, why: errKo(e) } : null; }
  },
  // 회의 기록 직전 한 번: 하루 확인 + 줄마다 검사할 함수 (b → { ip } 또는 {}) · 같은 코인 회의 결과(res·others·extras)에 r.ip · r.ipd 를 붙임
  //  회의실 매수 표시 a:1 = 승우 매수이고 확신이 매수 직전(propose)과 같은 기준(⭐ 완화 · 🧪 맛보기 폭 포함) 이상 — 확신이 모자라 어차피 안 살 것은 아님
  //  승우 결재 전에 거른 후보(reason 'insp'): 🎲 표본 감사로 판단이 있으면 au:1 (a 는 그 판단대로) · 없으면 x:1 (회의실 매수를 모름 → 증명·비교에서 빠짐)
  //  reOf: 기록 단계에서 한 번 읽은 거래 일지로 '판 지 몇 분'을 주는 함수 (없으면 엔진 reOf) · 회의 중 감사 묶음이 있으면 그 판정 객체를 그대로 씀
  inspPrep(res, snap, now = Date.now(), reOf = null) {
    const none = () => ({});
    try {
      const m0 = this.inspM; this.inspM = null; // 회의 중 감사 묶음은 이 기록에서 한 번 쓰고 버림
      if (this.cfg?.inspectPanel === 'off') return none;
      const m = m0 && !m0.none && snap && m0.snap === snap ? m0 : meetBuild(this, snap, now, reOf);
      if (!m) return none;
      const rs = [res, ...(res?.others || []), ...(res?.extras || [])].filter(r => r?.market);
      let nc = null; try { nc = +this.needConf?.(); } catch { nc = null; }
      const band = +this.cfg?.probeBand > 0 ? +this.cfg.probeBand : 0;
      const willBuy = r => { if (r.ace?.decision !== 'BUY') return false; const c = +r.ace.confidence; return r.forceProbe || !fin(nc) || !fin(c) || c >= nc - (r.strong ? STRONG.confRelief : 0) - band; };
      const buy = new Set(rs.filter(willBuy).map(r => r.market));
      //  🧭 v171: 토론 전에 거른 표본 감사 회의(r.cf)는 도현에서 멈췄어도 회의실 판단(안 삼)을 앎 → au · 기록 줄 ip.cf:1 (기록만 회의 표시) · 토론 전에 거름 ip.pre:1
      //  🔧 v226.19 승우를 실제로 거친 표본만 au (도현 빼기 표본이 승우 한도로 멈췄으면 x · 도현 회의에서 도현이 멈춘 표본은 판단을 앎)
      const cut = new Map(rs.filter(r => r.reason === 'insp' || r.reason === 'zocap').map(r => [r.market, r.reason === 'insp' && !!(r.ace || (r.cf && !r.zo && r.zen?.verdict && !r.zen.zo))])); // 🧑‍⚖️ v191 승우 한도(zocap)도 회의실 판단을 모름 → x
      //  🔧 v226.19 wb: 도현 빼기에서 대기 작전 없이 막은 🪝 대기 (기록만 · 증명된 🪝 대기는 실전에서 눌림 대기라 증명에 안 셈)
      const tag = new Map(rs.filter(r => r.reason === 'insp').map(r => [r.market, { ...(r.cf ? { cf: 1 } : {}), ...(r.ipre ? { pre: 1 } : {}), ...(r.insp?.act === 'W' ? { wb: 1 } : {}) }]));
      return b => {
        try {
          if (m.tmp && !m.seen(b.market)) return {}; // 🔧 v192.1 🧮 임시 규칙은 회의 중 다인이 본 후보만 (🔍 구조 매수·🩳 그림자 숏 등 다른 줄은 예전 그대로 판정 없음)
          const x = m.of(b, reOf);
          if (!x) return {};
          const ip = x.ip;
          if (buy.has(b.market)) ip.a = 1;
          if (rs.some(r => r.market === b.market && r.insp?.half && r.insp.half !== 'w')) ip.gh = 1; // 🌫 v226.19 회색 ×0.5 로 넘김
          if (rs.some(r => r.market === b.market && r.insp?.half === 'w')) ip.dw = 1; // ⛔ v228.16 입뺀 대신 ⚠ 경고로 넘김 (v 'N' 그대로 → 증명에 다인 거부로 셈 · 회의실 판단을 앎)
          if (cut.has(b.market)) { if (cut.get(b.market)) ip.au = 1; else ip.x = 1; Object.assign(ip, tag.get(b.market)); }
          for (const r of rs) if (r.market === b.market) { r.ip = ip; r.ipd = x.r; }
          return { ip };
        } catch { return {}; }
      };
    } catch { return none; }
  },
  // 🎯 v212 전담 데스크 매수 감사 (코드 · AI 0원): 회의와 같은 검사(meetBuild → inspRow · 같은 판정 객체)를 데스크 코인 후보 하나에
  //  회의 묶음(this.inspM)은 안 건드림 · 정식 🧮 규칙만 (임시 규칙 없음) · 못 보면 null → { v: 'B'|'N'|'W', P, C, pv, f }
  inspDesk(pick, now = Date.now()) {
    try {
      if (this.cfg?.inspectPanel === 'off' || !pick?.market) return null;
      const m = meetBuild(this, { at: now, picks: [pick], market: {} }, now, null, false, {});
      const x = m?.of({ market: pick.market, name: pick.name });
      const ip = x?.ip; if (!ip || ip.tmp || !['B', 'N', 'W'].includes(ip.v)) return null;
      return { v: ip.v, P: ip.P ?? 0, C: ip.C ?? 0, pv: ip.pv ?? null, f: Array.isArray(ip.f) ? ip.f.slice(0, 3) : [] };
    } catch { return null; }
  },
  // 실전 거부권 (propose 가 회의실 매수 결정 뒤 부름): null = 예전 그대로 · 'N' = 안 삼 · 'W' = 🪝 눌림 대기 (canWait 아니면 'N')
  inspVeto(res, canWait = false) {
    try {
      const ip = res?.ip;
      if (res?.insp?.half) return null; // 🌫 v226.19 회색 구간 ×0.5 로 통과시킨 후보 (크기는 propose 가 ×0.5)
      if (!ip || ip.tmp || ip.v === 'B' || !inspLive(this.cfg)) return null; // 🔧 v192.1 🧮 임시 규칙 판정은 매수 직전 거부권에 안 씀 (증명된 정식 버전만)
      const st = inspState();
      if (!st || st.mode !== 'live' || st.pv !== ip.pv) return null;
      return ip.v === 'W' && canWait ? 'W' : 'N';
    } catch { return null; }
  },
  inspNo(res) {
    try { const c = claimKo(res?.ipd); this.ui.say('INSP', `🔍 감사: 안 사기 (주장 ${c || res?.ip?.f?.join(', ') || '—'}) · ${res?.name || ''}은 회의실이 사기로 했지만 이번엔 안 삽니다 (사기 ${res?.ip?.P ?? 0} vs 안 사기 ${res?.ip?.C ?? 0}).`); } catch { /* 말풍선 실패해도 안 삼 */ }
    try { return this.noAgain(res.pick, 'insp'); } catch { return 'insp'; }
  },
  // 🪝 대기: 이미 만든 매수(pending)를 🪝 추격 대기와 같은 방식으로 (손절 폭 × 깊이 · 5분 · 🔬 부검 눌림과 겹치면 깊은 값 하나) · 짝 기록(🪝 깊이 조정용)은 안 남김
  inspChase(res, price, sz, autDip = 0, now = Date.now()) {
    try {
      const p = this.st.pending;
      if (!p || !(sz?.stopPct > 0) || !(price > 0)) return false;
      let f = CHASE.f0; try { f = chaseTune(chaseLog()).f ?? CHASE.f0; } catch { f = CHASE.f0; }
      const dd = Math.max(chaseDepth(f, sz.stopPct), autDip || 0), px = price * (1 - dd / 100);
      p.dip = { since: now, d: dd, px, until: now + CHASE.waitMin * 60e3, chase: 1, f, ip: 1, ...(autDip ? { aut: autDip } : {}) };
      this.save();
      const c = claimKo(res?.ipd);
      this.ui.say('INSP', `🔍 감사: 🪝 대기 (주장 ${c || '—'}) · ${res.name} 바로 안 사고 ${dd}% 아래 ${(+px.toPrecision(6)).toLocaleString()}원에 오면 삽니다 (${CHASE.waitMin}분 · 위로 돌파 대기는 안 해요).`);
      return true;
    } catch { return false; }
  },
};

// ── 📸 · 📋 한 줄 ──────────────────────────────────────────────────────────
export function inspSummary(cfg = {}, list = preds(), now = Date.now()) {
  if (cfg?.inspectPanel === 'off') return { off: true };
  const cal = loadCal(), st = cal ? inspSync(cal, list, now) : null;
  if (!st) { let n = null; try { n = numStats(list, now).nAbove; } catch { n = null; } return { st: null, nAbove: n, need: CAL.needN }; } // 🧮 규칙 전: 문턱 위 몇 건 모였나
  return { st, g: proofStats(roomRows(list, st.pv)), act: st.mode === 'live' && inspLive(cfg), zero: !cal.rules?.length, pz: provZero(cal) };
}
export function inspKit(cfg = {}, list = preds(), now = Date.now()) {
  const s = inspSummary(cfg, list, now);
  if (s.off) return ['⚙ 끔', ''];
  if (!s.st) return ['모으는 중', `🧮 규칙이 생기면 시작${s.nAbove != null ? ` (문턱 위 ${s.nAbove}/${s.need}건)` : ''}`];
  const st = s.st, g = s.g;
  const state = st.mode === 'live' ? (s.act ? '✓ 실전 거부권' : cfg?.inspectPanel === 'shadow' ? '증명됨 (⚙ 그림자)' : '증명됨 (⚡스캘핑에서만)') : zoVeto(cfg) ? '🧑‍⚖️ 증명 전 거부권 (판정 단계 빼기)' : '👻 그림자';
  return [state, `v${st.pv} · 거부 ${g.n}/${PROOF.minN}건 · 비교한 날 ${g.B}/${PROOF.minDays}일 · t ${g.t ?? '—'}${s.zero ? ` · 🧮 규칙 0개${s.pz ? ' (판정 단계 빼기 회의는 🧮 임시 규칙)' : ''}` : ''}`];
}

// ── 기록 탭 카드 '🔍 감사관 다인 (코드 · 0원)' ────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}`);
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
const staffKo = k => (k === 'TC' ? `${nameOf('TARO')}(코드)` : k === 'Q' ? '후보 품질' : nameOf(k));
const ruleOf = (cal, id) => (cal?.rules || []).find(r => r.id === id);
const idKo = (cal, id) => { const r = ruleOf(cal, id); return r ? `${r.side === 'pro' ? '👍' : '👎'} ${ruleKo(r)}` : id; };
// 📏🌫 v226.19 규칙 하나씩 성적 · 회색 구간 ×0.5 (저장된 하루 확인 값만 읽음)
export function ruleLines(cfg = {}) {
  const st = ruleState(), md = ydMode(cfg, 'inspRule');
  return PRIOR.map(r => { const s = st.sc?.[r.id] || {}, off = !!st.off?.[r.id] && md === 'auto';
    return { id: r.id, ko: ruleKo(r), off, would: !off && !!s.ok, n: s.n ?? 0, B: s.B ?? 0, mean: s.mean ?? null, t: s.t ?? null, crit: s.crit ?? null }; });
}
export function inspPlusHtml(cfg = {}) {
  try {
    const md = ydMode(cfg, 'inspRule'), gm = ydMode(cfg, 'inspGray'), MK = { auto: '⚙ 자동', shadow: '⚙ 그림자', off: '⚙ 끔' };
    const rows = ruleLines(cfg).map(x => `<tr><td>${esc(x.ko)}</td><td>${x.n}건 · ${x.B}일</td><td class="${cls(x.mean)}">${x.mean == null ? '—' : `${sg(x.mean)}%`}</td><td>t ${x.t ?? '—'} / ${x.crit ?? '—'}</td><td>${x.off ? '꺼짐' : x.would ? '끌 후보' : '켬'}</td></tr>`).join('');
    const g = grayState(), c = g.chk || {}, cp = g.chkP || {}, gk = (on, x) => (on && gm === 'auto' ? '✓ 켜짐' : x.ok ? '증명됨 (⚙ 자동이면 켬)' : '기록 중');
    return `<h3>📏 임시 규칙 하나씩 성적 (${MK[md]})</h3><table class="sb"><tr><th>규칙</th><th>막은 후보</th><th>샀다면</th><th>t / 기준</th><th>상태</th></tr>${rows}</table>`
      + `<p class="note">정식 규칙 전 임시 규칙이 맞은 후보를 '샀다면'(비용 뺌)으로 채점해요. 막은 후보가 확실히 이겼으면(묶음 ${RULE.minN}↑ · ${RULE.minDays}일↑ · 📋 기준 t · 앞뒤 절반 + · 가장 좋은 코인·날 빼도 +) ⚙ 자동일 때만 그 규칙을 끄고, 다시 + 가 아니면 켜요.</p>`
      + `<h3>🌫 회색 구간 ×0.5 (${MK[gm]})</h3>` + [['막힘 → ×0.5로 삼', g.on, c], ['통과 → ×0.5', g.onP, cp]].map(([ko, on, x]) => `<p>${ko}: ${gk(on, x)} · ${x.n ?? 0}/${GRAY.minN}건 · ${x.B ?? 0}/${GRAY.minDays}일 · 바꿨을 때 날짜 평균 ${x.mean == null ? '—' : `${sg(x.mean)}%p`} · t ${x.t ?? '—'} / ${x.crit ?? '—'}</p>`).join('')
      + `<p class="note">차이(안 사기 − 사기)가 문턱 ±${GRAY.band} 안인 후보를 막지도 다 사지도 않고 ×${GRAY.x}로 샀다면 (회의실이 살 후보만 · 비용 뺌).</p>`;
  } catch { return ''; }
}
// list: 예측 기록 · cfg: 설정 · msg: '다시 맞추기' 뒤 한 줄
export function inspCard(list = preds(), cfg = {}, now = Date.now(), msg = '') {
  const off = cfg?.inspectPanel === 'off', note = msg ? `<p class="note">${esc(msg)}</p>` : '';
  const who = `<table class="sb"><tr><th>검사원</th><th>쪽</th><th>묻는 것</th></tr>${INSPECTORS.map(x => `<tr><td>${x.ico} ${esc(x.ko)}</td><td>${x.side === 'pro' ? '사기' : '안 사기'}</td><td>${esc(x.ask)}</td></tr>`).join('')}</table>`
    + `<p class="note">감사관 다인 = 검사원 4명을 합친 직원 (코드 · AI 0원). 검사원은 자기 숫자(🧮 숫자표 일부 · 직원 점수 포함)만 봐요. 점수판 합계·문턱·다른 검사원·뉴스 글·시장 분위기는 안 봐요. 말은 🧮 고정 규칙이 지금 숫자에서 맞을 때만 하고, 숫자는 코드가 다시 확인해요. 증명 전엔 리스크 팀 다음에 말만 하고(👻 그림자), 증명되면 승우 결재 전에 감사해요: '안 사기'면 승우를 안 부르고, '사기'·'🪝 대기'는 승우에게 한 줄로 알려요.</p>`;
  if (off) return `<p><b>⚙ 꺼짐</b> · 검사도 기록도 안 해요 (예전 그대로).</p>${who}${note}`;
  const c = numCalNow(list, now), cal = c.cal;
  if (!cal) return `<p><b>기록 모으는 중</b> · 🧮 규칙이 생기면 (문턱 위 후보 ${c.nAbove}/${c.need}건) 검사원 4명이 말하기 시작해요. 그 전엔 조용해요.</p>${who}${note}`;
  const st = inspSync(cal, list, now) || {};
  const cur = ipRows(list, p => p.ip.pv === st.pv, false), next = inspWeights(list), krw = krwPerPct(cfg);
  // 상태
  const days = st.at ? Math.max(1, Math.round((now - st.at) / 86400e3)) : 0;
  const state = st.mode === 'live' ? `✓ 실전 거부권 (${st.since ? kst(st.since) : ''}부터)${!inspLive(cfg) ? (cfg?.inspectPanel === 'shadow' ? ' · ⚙ 그림자라 실제로는 안 막음' : ' · ⚡스캘핑에서만 막음') : ''}` : `${zoVeto(cfg) ? '🧑‍⚖️ 증명 전이지만 판정 단계 빼기라 거부권 씀 (🎲 4개 중 1개는 승우 판단만 기록 → 증명 자료)' : '👻 그림자'} ${days}일째${st.rev ? ` (${kst(st.rev)} 되돌림 뒤 다시 증명 중)` : ''}`;
  const head = `<p><b>${esc(state)}</b> · v${st.pv} (${st.at ? kst(st.at) : '—'} 시작 · 🧮 규칙 v${cal.pv} ${cal.rules.length}개)${cal.rules.length ? '' : `<br><small class="muted">🧮 정식 규칙으로는 다인이 막는 게 없어요${provZero(cal) ? ' · 정식 규칙 0개라 판정 단계 빼기 회의는 🧮 임시 규칙(뻔한 위험만 · 증명 자료 아님)으로 일해요' : ''} · 다음 기록 고비에 저절로 한 번 더 맞춰 봐요 (그 전에 🧮 숫자 재검사의 '다시 맞추기'를 눌러도 돼요)</small>`}<br><small class="muted">🧮 ${autoText(cal).map(esc).join(' · ')}</small><br><small class="muted">다음 확인: 한국 날짜가 바뀐 뒤 첫 회의 · ${st.mode === 'live' ? `최근 ${PROOF.revDays}일 실전에서 거부한 거래가 통과시킨 거래보다 나았거나, 거부한 거래를 샀으면 벌었을 때(t ≤ ${PROOF.revT}) 그림자로 되돌려요` : `거부 ${PROOF.minN}건·비교한 날 ${PROOF.minDays}일을 넘고, 거부한 거래가 통과시킨 거래보다 확실히 나쁘기를 ${PROOF.looks}번 연속이면 실전`}. 다인은 회의실이 살 것을 막기만 하고, 더 사게 하는 일은 없어요 (승우 결재 전에 거르면 다음 후보·⭐ 추가 심사도 안 해요).</small></p>`;
  // 검사원 표
  const rate = x => (cur.length ? Math.round(cur.filter(r => String(r.p.ip.i || '').includes(x.code)).length / cur.length * 100) : null);
  const hot = [];
  const rows = INSPECTORS.map(x => {
    const rt = rate(x), nx = next[x.id] || {};
    if (rt != null && rt > INSP.hot * 100 && cur.length >= 10) hot.push(`${x.ico} ${x.ko} ${rt}%`);
    const sk = nx.B ? `${sg(nx.mt)}%p${nx.se != null ? ` (±${nx.se})` : ''} · ${nx.B}일` : '—';
    return `<tr><td>${x.ico} ${esc(x.ko)}</td><td>${rt == null ? '—' : `${rt}%`}</td><td>×${wOf(st.w, x.id)}</td><td class="${cls(nx.mt)}">${esc(sk)}</td><td>×${nx.w ?? 1}</td></tr>`;
  }).join('');
  const tbl = `<table class="sb"><tr><th>검사원</th><th>발언율</th><th>무게</th><th>실력 (말했을 때 − 안 했을 때)</th><th>다음 무게</th></tr>${rows}</table>`
    + `<p class="note">발언율 = 이 버전 문턱 위 후보 ${cur.length}건 중 말한 비율. 실력 = 말했을 때 − 안 말했을 때 결과 차이 (사기 쪽은 +가 좋고, 안 사기 쪽은 손해를 더 잘 집을수록 +) · 날짜마다 잰 차이의 평균을 날짜 수가 적으면 작게 줄인 값이에요 (괄호 ± = 흔들림 폭). 무게는 버전이 바뀔 때만 '다음 무게'로 바뀌어요 (지금은 정보만).</p>`
    + (hot.length ? `<p class="note">⚠ ${esc(hot.join(' · '))}: 90% 넘게 말해서 후보를 잘 못 가려요.</p>` : '');
  // 오늘
  const today = kstDay(now), td = list.filter(p => p?.src === 'TEAM' && p.ip?.pv === st.pv && kstDay(Date.parse(p.at)) === today);
  const up = td.filter(p => fin(p.total) && nbOf(p) != null && p.total >= nbOf(p)), cnt = (a, v) => a.filter(p => p.ip.v === v).length;
  const todayH = `<p>오늘 문턱 위 ${up.length}건: 사기 ${cnt(up, 'B')} · 안 사기 ${cnt(up, 'N')} · 🪝 대기 ${cnt(up, 'W')}<br><small class="muted">문턱 아래까지 전체 ${td.length}건 (사기 ${cnt(td, 'B')} · 안 사기 ${cnt(td, 'N')} · 🪝 대기 ${cnt(td, 'W')})</small></p>`;
  // 회의실과 비교 (이 버전 문턱 위)
  // 승우 결재 전에 걸러 회의실 판단을 모르는 줄(ip.x)은 '같은 결론' 비교에서 뺌 (🎲 표본 감사 줄은 판단이 있어 넣음)
  const known = cur.filter(r => r.p.ip.x !== 1), rb = known.filter(r => roomBuy(r.p)), agree = known.filter(r => roomBuy(r.p) === (r.p.ip.v === 'B')).length;
  const pre = cur.filter(r => r.p.ip.x === 1 || r.p.ip.au === 1), au = pre.filter(r => r.p.ip.au === 1).length;
  const roomH = `<p>회의실과 같은 결론 ${known.length ? Math.round(agree / known.length * 100) : '—'}% (${known.length}건) · 회의실이 살 ${rb.length}건 중 다인 안 사기 ${rb.filter(r => r.p.ip.v === 'N').length}건 · 🪝 대기 ${rb.filter(r => r.p.ip.v === 'W').length}건</p>`
    + (pre.length ? `<p class="note">승우 결재 전에 거른 후보 ${pre.length}건 (🎲 표본 감사 ${au}건: 승우 판단만 기록하고 안 삼 · 나머지는 승우를 안 불러 AI를 아낌). 증명·되돌리기는 회의실 판단을 아는 줄만 써요.</p>` : '');
  // 증명 (회의실이 살 후보 안에서: 막은 것 vs 통과시킨 것)
  const g = proofStats(roomRows(list, st.pv), krw), ok = (b, t) => `${b ? '✓' : '✗'} ${t}`;
  const proofH = `<div class="grid3"><div><span>거부한 거래</span><b>${g.n}/${PROOF.minN}</b><span>비교한 날 ${g.B}/${PROOF.minDays}일</span></div>`
    + `<div><span>거부 − 통과 (실력)</span><b class="${cls(g.day)}">${g.day == null ? '—' : `${sg(g.day)}%p`}</b><span>t ${g.t ?? '—'} · 기준 ${g.crit ?? '—'}</span></div>`
    + `<div><span>거부해서 아낀 몫</span><b class="${cls(g.mean)}">${g.mean == null ? '—' : `${sg(g.mean)}%p`}</b><span>${g.krw == null ? '—' : `≈ ${sg(g.krw)}원/건`}</span></div></div>`
    + `<p class="note">${esc([ok(g.h1 > 0 && g.h2 > 0, `실력 앞·뒤 절반 ${sg(g.h1)} · ${sg(g.h2)}`), ok(g.raw > 0, `안 자른 값 실력 ${sg(g.raw)}`), ok(g.mean > 0 && g.rawS > 0, '거부한 거래 평균 손해'), `연속 통과 ${st.mode === 'live' ? PROOF.looks : st.looks || 0}/${PROOF.looks}`].join(' · '))}<br>`
    + `회의실(승우)이 확신 기준까지 넘어 실제로 살 후보만 봐요. 그 안에서 다인이 '안 사기'로 거부한 거래와 '사기'로 통과시킨 거래(${g.nP}건)를 "규칙대로 팔았으면"(비용 뺌)으로 비교해요. `
    + `실력 = 거부한 거래가 통과시킨 거래보다 얼마나 나빴나 (같은 날끼리 비교 · +면 나쁜 걸 골라 거부함). 회의실 매수가 다 지는 날엔 아무거나 거부해도 '아낀 몫'이 + 로 나와서, 아낀 몫만으로는 실력이 증명되지 않아요. `
    + `그래서 실력이 기준을 넘고(날짜가 적을수록 기준이 높음) 거부한 거래도 평균 손해여야 실전에 써요. 1%p ≈ ${krw.toLocaleString()}원 (같은 모드 최근 거래 크기). 🪝 대기는 어느 쪽에도 안 셈 (실전에서도 눌림에 오면 사니까). 이 버전(v${st.pv}) 기록만 셈.</p>`;
  const live = st.mode === 'live' ? (() => { const rv = revertStats(list, st, now); return `<p class="note">실전 최근 ${PROOF.revDays}일: 거부 ${rv.n}건 · 실력(거부 − 통과) ${sg(rv.day)}%p (t ${rv.t ?? '—'} · ${rv.B}일) · 거부해서 아낀 몫 날짜 평균 ${sg(rv.lvDay)}%p (t ${rv.lvT ?? '—'}). 둘 중 하나라도 평균 < 0 이고 t ≤ ${PROOF.revT} 이면 그림자로 되돌려요.</p>`; })() : '';
  // 👥 직원 점수와 같이 보기
  const pool = ipRows(list, null, false), grpB = pool.filter(r => r.p.ip.v === 'B'), grpN = pool.filter(r => r.p.ip.v !== 'B');
  const av = (a, k) => { const v = a.map(r => +r.p.parts?.[k]).filter(fin); return v.length ? r2(mean(v)) : null; };
  const used = {}; for (const r of pool) for (const id of r.p.ip.f || []) if (id.startsWith('sc_')) { const k = id.replace(/^sc_|_(hi|lo)$/g, ''); used[k] = (used[k] || 0) + 1; }
  const staffT = `<table class="sb"><tr><th>직원</th><th>다인 사기 후보</th><th>안 사기·대기 후보</th><th>주장에 씀</th></tr>${STAFF.map(k => `<tr><td>${esc(staffKo(k))}</td><td>${sg(av(grpB, k))}</td><td>${sg(av(grpN, k))}</td><td>${used[k] || 0}번</td></tr>`).join('')}</table>`;
  const recent = pool.slice(-5).reverse().map(r => {
    const pt = STAFF.filter(k => fin(+r.p.parts?.[k]) && +r.p.parts[k] !== 0).map(k => `${staffKo(k)} ${sg(+r.p.parts[k])}`).join(' · ') || '직원 점수 0';
    const cl = (r.p.ip.f || []).slice(0, 2).map(id => idKo(cal, id)).join(' / ');
    return `<div class="row"><span>${esc(kst(r.t))} ${esc(String(r.m).replace(/^KRW-/, ''))} · <b>${esc(VERDICT_KO[r.p.ip.v] || r.p.ip.v)}</b> (사기 ${r.p.ip.P} vs 안 사기 ${r.p.ip.C})${roomBuy(r.p) ? ' · 회의실 매수' : ''}</span><small>👥 ${esc(pt)}${cl ? `<br>🔍 ${esc(cl)}` : ''}${fin(r.p.xr) ? ` · 결과 ${sg(r.p.xr)}%` : ''}</small></div>`;
  }).join('');
  const staffH = `<h3>👥 직원 분석과 같이 보기</h3><p class="note">검사원도 직원 점수(민재·재윤·기찬·헌재·영민·하준 · 민재 코드 · 후보 품질)를 숫자 하나로 봐요 (예: 🏔 은 차트·분위기 점수가 높은데 이미 오른 것, 🎭 은 수급·체결·뉴스 점수가 높은데 돈이 안 따라온 것). 문턱 위 후보 ${pool.length}건에서 다인 판정별 직원 평균 점수 ('주장에 씀' = 후보마다 센 규칙 ${INSP.fTop}개 안에 그 직원 점수 규칙이 든 횟수):</p>${staffT}${recent ? `<h3>최근 문턱 위 후보</h3>${recent}` : ''}`;
  const hist = (st.hist || []).slice(0, 5).map(h => `<div class="row"><span>${esc(kst(h.at))} v${h.pv}</span><small>${esc(h.why || h.k)}</small></div>`).join('');
  return head + who + `<h3>검사원 4명</h3>${tbl}<h3>오늘</h3>${todayH}${roomH}<h3>거부권 증명 (v${st.pv})</h3>${proofH}${live}${inspPlusHtml(cfg)}${staffH}`
    + (hist ? `<h3>바뀐 기록</h3>${hist}` : '')
    + (calRO() ? `<p class="note">☁️ 서버 모드: 🔍 다시 맞추기는 서버 안의 앱이 해요 (이 폰은 보기만)</p>` : `<div class="btnrow"><button type="button" id="insp-recal">🔍 다시 맞추기</button></div><p class="note">다시 맞추기 = 🧮 규칙을 지금 기록으로 다시 맞추고(모자라면 그대로) 무게도 새로 → 새 버전으로 그림자부터 다시 증명해요.</p>${note}`);
}
