// ⛔ v228.16 다인 입뺀은 '형편없는 코인'만 (⚙ inspTerr · 기본 켬)
//  다인이 '안 사기'(또는 막는 🪝 대기)라고 해도 코드가 숫자로 확인한 심한 위험이 있을 때만 회의를 끝냄 (입뺀)
//   · 극단 위험 하나(업비트 유의·거래지원 종료 · 빗썸 유의)면 그것만으로 입뺀
//   · 아니면 심한 위험 2개↑ (입뺀 비율이 너무 높으면 3개↑)
//  그 밖의 '안 사기'는 ⚠ 경고: 회의는 그대로 (토론 → 리스크 팀 → 승우) · 경고 한 줄이 리스크 팀·승우에게 감 · 사면 크기 ×0.5
//  기록: ip.v 는 다인 의견 'N' 그대로 (증명·성적에 그대로 셈 · 회의실 판단을 알게 돼 오히려 자료가 늚) · 경고로 넘긴 줄은 ip.dw 1
//  입뺀 비율 지킴: 다인이 본 후보 최근 50개 중 입뺀이 25%(⚙ inspTerrCap) 넘으면 → 3개↑·극단 위험만 막음 (20% 밑으로 내려오면 다시 2개↑)
import { load, save } from './store.js';

// 문턱은 일부러 🧮 임시 규칙(PRIOR: 호가 0.5% · 거래대금 0.4배 · RSI 82 · 15분 6%)보다 훨씬 엄하게: '정말 형편없음'만
export const TERR = {
  cap: 0.25, // 입뺀 비율 한도 (⚙ inspTerrCap %) · 넘으면 더 엄하게
  capLo: 0.05, // 한도보다 이만큼 내려와야 다시 느슨하게 (들쭉날쭉 막기)
  win: 50, // 최근 후보 몇 개로 비율을 셀까
  minN: 20, // 이만큼 쌓이기 전엔 비율 지킴 안 함
  need: 2, // 평소: 심한 위험 몇 개↑면 입뺀
  needTight: 3, // 비율 한도를 넘었을 때
  spread: 1.0, // 호가 차이 % ↑ (사고팔 때 1% 넘게 잃음)
  valX: 0.2, // 5분 거래대금이 평소의 0.2배↓ (거래가 거의 없음)
  v24: 1e8, // 24시간 거래대금 1억 원↓ (market.js MIN_VALUE_KRW 와 같음)
  chaseR15: 8, // 15분 8%↑ 급등 추격
  chaseRsi: 88, // 5분 RSI 88↑
  wall: 0.5, // … 그런데 위 매도벽이 0.5% 안
  buyLo: 40, // … 또는 시장가 매수 체결 40%↓ (사는 힘 없음)
  rr: 0.5, // 비용 뺀 손익비 0.5↓
  ev: -0.5, // 비용 뺀 기대 수익(비슷한 장면 · 시뮬) −0.5%↓
  reMin: 20, // 이 코인을 판 지 20분 안 (방금 손절한 코인 다시 사기)
  miss: 3, // 핵심 숫자 5개(호가·거래대금·15분·RSI·손익비) 중 3개↑ 없음
  key: 'inspVetoWin',
};
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const n = v => (fin(v) ? +v : null);
// 숫자표(numTable) + 후보(pick) + 엔진 꼬리표(ext.warn) → 위험 [{ id, ko, sev: 'x' 극단 | 's' 심함 }]
export function flagsOf(table, pick, ext = {}) {
  const t = table && typeof table === 'object' ? table : {}, out = [];
  const add = (id, ko, sev = 's') => out.push({ id, ko, sev });
  try {
    if (ext?.warn) add('warn', typeof ext.warn === 'string' ? ext.warn : '유의·거래지원 종료', 'x');
    const sp = n(t.spread) ?? n(pick?.book?.spreadPct);
    if (sp != null && sp >= TERR.spread) add('spread', `호가 차이 ${sp}%`);
    const vx = n(t.valX), v24 = n(pick?.ticker?.value24hKRW);
    if ((vx != null && vx <= TERR.valX) || (v24 != null && v24 < TERR.v24)) add('thin', vx != null && vx <= TERR.valX ? `거래대금 평소 ${vx}배` : `24시간 거래대금 ${Math.round(v24 / 1e6)}백만 원`);
    const r15 = n(t.r15), rsi = n(t.rsi), wl = n(t.wall), by = n(t.buy);
    if (((r15 != null && r15 >= TERR.chaseR15) || (rsi != null && rsi >= TERR.chaseRsi)) && ((wl != null && wl <= TERR.wall) || (by != null && by <= TERR.buyLo))) add('chase', `급등 추격 (15분 ${r15 ?? '?'}% · RSI ${rsi ?? '?'})`);
    const rr = n(t.rr), ke = n(t.knnEv), me = n(t.mcEv);
    if ((rr != null && rr <= TERR.rr) || (ke != null && ke <= TERR.ev) || (me != null && me <= TERR.ev)) add('ev', rr != null && rr <= TERR.rr ? `손익비 ${rr}` : `기대 수익 ${ke != null && ke <= TERR.ev ? ke : me}%`);
    const re = n(t.reMin);
    if (re != null && re >= 0 && re <= TERR.reMin) add('re', `판 지 ${re}분`);
    const miss = ['spread', 'valX', 'r15', 'rsi', 'rr'].filter(k => n(t[k]) == null).length;
    if (miss >= TERR.miss) add('miss', `숫자 ${miss}개 없음`);
  } catch { /* 모르면 위험 없음으로 (막지 않음 쪽) */ }
  return out;
}
// 형편없음? (극단 하나 또는 심한 위험 need 개↑)
export function terrible(flags = [], tight = false) {
  const fs = Array.isArray(flags) ? flags : [];
  if (fs.some(f => f?.sev === 'x')) return true;
  return fs.filter(f => f?.sev === 's').length >= (tight ? TERR.needTight : TERR.need);
}
export const terrOn = cfg => cfg?.inspTerr !== false;
export const capOf = cfg => { const v = cfg?.inspTerrCap; return fin(v) && +v >= 5 && +v <= 100 ? +v / 100 : TERR.cap; };

// ── 입뺀 비율 지킴 (저장 'inspVetoWin' { a: [{ k, v }] 새것 뒤 · tight }) ──
export function winRead() {
  try { const s = load(TERR.key, null); return { a: Array.isArray(s?.a) ? s.a.filter(e => e && typeof e === 'object').slice(-TERR.win) : [], tight: !!s?.tight }; } catch { return { a: [], tight: false }; }
}
export const winShare = a => (a.length ? a.filter(e => e.v === 1).length / a.length : 0);
// 후보 하나(k)의 결과를 넣음 (같은 k 는 한 번만 · 이미 있으면 그때 값) → { tight, flip: 'on'|'off'|'' , share, n, v }
export function winPush(k, v, cfg = {}) {
  const s = winRead(), cap = capOf(cfg);
  const had = k ? s.a.find(e => e.k === k) : null;
  if (had && (had.v === 1 || !v)) return { tight: s.tight, flip: '', share: winShare(s.a), n: s.a.length, v: had.v };
  if (had) had.v = 1; // 토론 전엔 통과였다가 승우 전에 입뺀이 된 후보: 같은 칸을 입뺀으로 (두 번 세지 않음)
  else s.a.push({ k: k || '', v: v ? 1 : 0 });
  const a = s.a.slice(-TERR.win), sh = winShare(a);
  let tight = s.tight;
  if (a.length >= TERR.minN && sh > cap) tight = true;
  else if (sh <= cap - TERR.capLo || a.length < TERR.minN) tight = false;
  const flip = tight !== s.tight ? (tight ? 'on' : 'off') : '';
  try { save(TERR.key, { a, tight }); } catch { /* 저장 못 해도 판정은 그대로 */ }
  return { tight, flip, share: sh, n: a.length, v: v ? 1 : 0 };
}
export const winGet = k => { try { return k ? winRead().a.find(e => e.k === k) || null : null; } catch { return null; } };
export const flipKo = (r, cfg) => r?.flip === 'on'
  ? `🛡 다인 입뺀 비율 ${Math.round(r.share * 100)}% > ${Math.round(capOf(cfg) * 100)}% (최근 ${r.n}개) → 형편없음 ${TERR.needTight}개↑·유의 종목만 막음`
  : r?.flip === 'off' ? `🛡 다인 입뺀 비율 ${Math.round(r.share * 100)}% (최근 ${r.n}개) → 다시 형편없음 ${TERR.need}개↑면 막음` : '';
