// 🔍 v223 "왜 안 샀나" 한 줄 (그림만 · 매매·관문·AI 지시문엔 안 씀 · AI 0원)
//  대표님: "합의 5/7 인데 왜 안 샀어?" → 합의 카드 후보마다 실제로 멈춘 단계와 이유 한 줄
//  단계: 분석 → 토론 → 다인 → 리스크 → 승우 → 성안 (주문)
//  재료는 이미 있는 것만: 회의 결과 객체(도현·다인·리스크 팀·승우) · 회의 notes (심사 안 한 이유) · 회의 뒤 엔진 결과(addOutcome)
//  모르는 단계는 지어내지 않고 '이유 기록 없음'
import { CS } from './consensus.js';
import { cbLabel } from './cnbase.js'; // 🤝 v228.x 바탕 크기별 이름
export const STEPS = ['분석', '토론', '다인', '리스크', '승우', '주문']; // 🔧 v228.121 성안은 다인에 합쳐짐 → 마지막 단계는 '주문'
export const DP_PIPE = '🏅 다인 반대 약함 → 줄여서 통과'; // 🏅 v228.175 고득점 다인 통과 (dainpass.js DPS.k 와 같음 · 가벼운 모듈이라 글만)
export const NO_WHY = Object.freeze({ st: -1, w: '이유 기록 없음' });
const fin = x => x != null && x !== '' && Number.isFinite(+x);
const cut = (s, n = 160) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const sg = v => (!fin(v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : '±'}${Math.abs(+v).toFixed(2)}`);
export const BUY_OUT = new Set(['buy', 'probe', 'wait', 'waitbuy', 'waitprobe', 'timing']);
const boughtW = r => (r === 'timing' ? '⏱ 타이밍 맛보기로 산 것 ✅' : /probe/.test(r) ? '🧪 맛보기로 산 것 ✅' : '산 것 ✅');

// 심사(토론)한 후보 → { st, w } (순수) · ok: 회의 통과(passes) · need: 승우 확신 기준 · claim: 다인 '안 사기' 주장 글 · rk: 위험 코드 → 글
//  band: 🧪 맛보기 폭 (passes 는 need − band 에서 자름) · r.wait: 대기 작전 (가격 오면 엔진이 다시 봄)
export function whyRes(r, { ok = false, need = null, band = 0, claim = '', rk = null } = {}) {
  if (!r || typeof r !== 'object') return { ...NO_WHY };
  const y0 = whyRes0(r, { ok, need, band, claim, rk });
  const y = r.wait && y0.st >= 0 && y0.st < 5 ? { st: y0.st, w: cut(`${y0.w} · ⏳ 대기 작전 냄 (가격 오면 다시 봄)`) } : y0;
  return r.zen?.dp && y.st > 2 ? { ...y, dp: 1 } : y; // 🏅 v228.175 고득점이라 다인 관망을 넘김 (단계 줄에 표시)
}
function whyRes0(r, { ok, need, band, claim, rk }) {
  const risk = cs => { try { return rk && Array.isArray(cs) && cs.length ? rk(cs) : ''; } catch { return ''; } };
  if (ok) return { st: 5, w: '회의 통과 ✅ · 주문 단계로' };
  if (r.reason === 'zocap') return { st: 4, w: '승우 오늘 결재 한도 다 씀' };
  if (r.reason === 'insp') {
    const ip = r.ip || {}, act = r.insp?.act === 'W' ? '🪝 대기' : '안 사기';
    return { st: 2, w: cut(`🔍 다인 감사: ${act} (사기 ${ip.P ?? 0} vs 안 사기 ${ip.C ?? 0})${r.ipre ? ' · 토론 전에 거름' : ''}${claim ? ` · ${claim}` : ''}${r.cf || r.insp?.audit ? ' · 🎲 표본 감사 (기록만)' : ''}`) };
  }
  if (r.reason === 'risk') { const no = (r.guard?.team && typeof r.guard.team === 'object' ? Object.values(r.guard.team) : []).filter(v => v && v.approve === false).length; return { st: 3, w: cut(r.riskWhy ? `${r.riskWhy}${r.riskTx ? ` · ${r.riskTx}` : ''} (승우 전)` : no >= 2 ? `🛡 리스크 팀 ${no}명 반대 (승우 전)` : '🧱 코드 안전장치가 막음 (승우 전)') }; } // 📝 v229 검토
  if (r.reason === 'zen') { const z = r.zen || {}, k = risk(z.risk_codes); return { st: z.dain ? 2 : 1, w: cut(`다인 ${z.dain && z.wait ? '🪝 대기' : z.verdict === 'AVOID' ? '피함' : '관망'}${fin(z.conviction) ? ` (확신 ${Math.round(+z.conviction)})` : ''}${k ? ` · ${k}` : ''}`) }; }
  if (r.reason === 'ace' && r.ace) {
    const a = r.ace, c = fin(a.confidence) ? Math.round(+a.confidence) : null, k = risk(a.risk_codes);
    const team = r.guard?.team && typeof r.guard.team === 'object' ? Object.values(r.guard.team) : [];
    const no = team.filter(v => v && v.approve === false).length;
    const dw = r.insp?.live && r.insp.act === 'W' ? ' · 🔍 다인 🪝 대기 말함' : '';
    const nd = fin(need) ? Math.round(+need) : null, bd = fin(band) && +band > 0 && nd != null ? Math.round(+need - +band) : null;
    if (a.ksW && a.decision !== 'BUY') return { st: 4, w: cut(`승우 거절 · ${a.ksW}`) }; // 🔍 v228.261 코드 결재의 진짜 이유 (확신 50은 거절 표시값일 뿐)
    if (a.decision === 'BUY' || a.bar) return { st: 4, w: cut(`승우 사자 · 확신 ${c ?? '—'} < ${bd != null ? `맛보기 기준 ${bd} (매수 ${nd})` : `기준 ${nd ?? '—'}`}${dw}`) };
    if (no >= 2) return { st: 4, w: cut(`승우 관망 · 리스크팀 ${no}명 반대 (확신 ${c ?? '—'})${k ? ` · ${k}` : ''}${dw}`) };
    return { st: 4, w: cut(`승우 관망 (확신 ${c ?? '—'})${k ? ` · ${k}` : ''}${dw}`) };
  }
  return { ...NO_WHY };
}

// 심사 안 한 후보: 회의 notes 한 줄 → { st, w } (순수)
export function whyNote(note) {
  const n = cut(note); if (!n) return { ...NO_WHY };
  const re = /지난 결론 (.+?) 재사용/.exec(n);
  if (n.startsWith('♻') && re) {
    const v = re[1], st = /다인/.test(v) ? 2 : /승우/.test(v) ? 4 : /도현/.test(v) ? 1 : 1;
    return { st, w: `♻ 20분 안 같은 코인 · 지난 결론 ${v} 재사용` };
  }
  if (/^✅/.test(n)) return { st: 5, w: n };
  return { st: 0, w: n.replace(/^심사 안 함: /, '심사 안 함 · ') };
}

// 합의 숫자 풀이 (순수): 직원 몫 합 + 바탕 = 합의 · 임시(배운 무게 없음)면 몫 합 − 비용
export function cnMath(row) {
  if (!row || !fin(row.ev)) return '';
  const gs = (Array.isArray(row.g) ? row.g : []).filter(fin).map(Number); if (!gs.length) return '';
  const sb = fin(row.sb) && +row.sb > 0 ? +row.sb : 0, ev0 = +row.ev - sb; // 🏅 v228.x 점수 가산 (합의 기대에 이미 더한 값)
  const s = gs.reduce((a, b) => a + b, 0), base = ev0 - s, sx = sb ? ` + 🏅 점수 가산 ${sg(sb)} (${row.sbS || '고정'})` : '';
  if (ev0 <= CS.lo + 1e-9 || ev0 >= CS.hi - 1e-9) return `몫 합 ${sg(s)} → ${sg(ev0)} (한도에서 자름)${sx}${sx ? ` = ${sg(row.ev)}` : ''}`;
  if (!row.raw && row.bk && fin(+row.b)) { const x = base - +row.b; return `몫 합 ${sg(s)} + ${cbLabel(row.bk, row.bn, row.bs)} ${sg(+row.b)}${Math.abs(x) >= 0.05 ? ` + 가점 ${sg(x)}` : ''}${sx} = ${sg(row.ev)}`; } // 🤝 v228.x 바탕 크기별 (반올림 차이는 숨김) · 🏅 점수 가산은 따로 한 번
  return row.raw ? `몫 합 ${sg(s)} − 비용 ${Math.abs(base).toFixed(2)}${sx} = ${sg(row.ev)}` : `몫 합 ${sg(s)} + 바탕 ${sg(base)}${sx} = ${sg(row.ev)}`;
}

// 줄에 쓸 최종 이유 (순수): 회의 뒤 엔진 결과(out)를 코인으로 맞춰 붙임 (산 것 ✅ · 관문: …)
//  out: { at, m, r, ko (엔진이 산다고 해 본 코인과 결과) · m0, r0, ko0 (↪ 1등이 막혀 대신 샀을 때 1등) · x: [{ m, r, ko }] (⭐ 추가 매수) · t: ⏱ 타이밍 맛보기 }
//  코인(m) 없는 결과(옛 기록·회의 중 오류)는 아무 줄에도 안 붙임
const gate = (ko, r) => cut(`관문: ${ko || (r ? `이유 기록 없음 (${r})` : '이유 기록 없음')}`);
export function whyOf(row, out = null, at = 0) {
  if (!row) return { ...NO_WHY };
  if (out && fin(out.at) && +out.at >= (+at || 0) && out.m) {
    const hit = row.m === out.m ? { r: out.r, ko: out.ko } : out.m0 && row.m === out.m0 ? { r: out.r0, ko: out.ko0 } : (Array.isArray(out.x) ? out.x : []).find(x => x && x.m === row.m) || null;
    if (hit && BUY_OUT.has(hit.r)) return { st: 5, w: boughtW(hit.r), buy: 1 };
    if (hit && out.t && row.m === out.m && row.o !== 'B') return { st: fin(row.st) ? +row.st : 4, w: cut(`${row.w || '이유 기록 없음'} · ⏱ 맛보기 못 함: ${hit.ko || hit.r || '이유 기록 없음'}`) };
    if (hit && row.o === 'B') return { st: 5, w: gate(hit.ko, hit.r) };
    if (row.o === 'B') return { st: 5, w: '회의 통과 · 주문 결과 기록 없음', nr: 1 };
  }
  if (fin(row.st) && +row.st >= -1 && +row.st <= 5 && row.w) return { st: +row.st, w: String(row.w) };
  return { ...NO_WHY };
}
// 한 줄 글 (테스트·화면 같은 셈)
export function whyText(row, out = null, at = 0) {
  const y = whyOf(row, out, at);
  if (y.st < 0) return `🔍 ${y.w}`;
  if (y.buy) return `🔍 ${y.w}`;
  if (y.st === 5) return `🔍 ${y.w}`;
  const m = y.st === 0 && fin(row.ev) && +row.ev <= 0 ? cnMath(row) : '';
  return `🔍 ${STEPS[y.st]}에서 멈춤 · ${y.w}${m ? ` · 합의 ${m}` : ''}`;
}
// 단계 줄: '분석 ✓ → 토론 ✓ → 다인 ✗ → 리스크 · → 승우 · → 성안 ·'
export function whyPipe(row, out = null, at = 0) {
  const y = whyOf(row, out, at); if (y.st < 0) return '';
  return STEPS.map((s, i) => (i === 2 && row.dp && y.st > 2 ? DP_PIPE : `${s} ${i < y.st ? '✓' : i === y.st ? (y.buy ? '✅' : y.st === 5 && row.o === 'B' && (!out || y.nr || !out.m) ? '…' : '✗') : '·'}`)).join(' → '); // 🏅 v228.175 다인 ✓ 대신 '🏅 고득점 → 다인 관망 넘음 (×0.5)'
}
