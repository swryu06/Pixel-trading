// 🔍 v223 "왜 안 샀나" 한 줄 (그림만 · 매매·관문·AI 지시문엔 안 씀 · AI 0원)
//  대표님: "합의 5/7 인데 왜 안 샀어?" → 합의 카드 후보마다 실제로 멈춘 단계와 이유 한 줄
//  단계: 분석 → 토론 → 다인 → 리스크 → 승우 → 성안 (주문)
//  재료는 이미 있는 것만: 회의 결과 객체(도현·다인·리스크 팀·승우) · 회의 notes (심사 안 한 이유) · 회의 뒤 엔진 결과(addOutcome)
//  모르는 단계는 지어내지 않고 '이유 기록 없음'
export const STEPS = ['분석', '토론', '다인', '리스크', '승우', '성안'];
export const NO_WHY = Object.freeze({ st: -1, w: '이유 기록 없음' });
const fin = x => x != null && x !== '' && Number.isFinite(+x);
const cut = (s, n = 160) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const sg = v => (!fin(v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : '±'}${Math.abs(+v).toFixed(2)}`);
export const BUY_OUT = new Set(['buy', 'probe', 'wait', 'waitbuy', 'waitprobe']);

// 심사(토론)한 후보 → { st, w } (순수) · ok: 회의 통과(passes) · need: 승우 확신 기준 · claim: 다인 '안 사기' 주장 글 · rk: 위험 코드 → 글
export function whyRes(r, { ok = false, need = null, claim = '', rk = null } = {}) {
  if (!r || typeof r !== 'object') return { ...NO_WHY };
  const risk = cs => { try { return rk && Array.isArray(cs) && cs.length ? rk(cs) : ''; } catch { return ''; } };
  if (ok) return { st: 5, w: '회의 통과 ✅ · 주문 단계로' };
  if (r.reason === 'zocap') return { st: 4, w: '승우 오늘 결재 한도 다 씀' };
  if (r.reason === 'insp') {
    const ip = r.ip || {};
    return { st: 2, w: cut(`🔍 다인 감사: 안 사기 (사기 ${ip.P ?? 0} vs 안 사기 ${ip.C ?? 0})${claim ? ` · ${claim}` : ''}${r.cf || r.insp?.audit ? ' · 🎲 표본 감사 (기록만)' : ''}`) };
  }
  if (r.reason === 'zen') { const z = r.zen || {}, k = risk(z.risk_codes); return { st: 1, w: cut(`도현 ${z.verdict === 'AVOID' ? '피함' : '관망'}${fin(z.conviction) ? ` (확신 ${Math.round(+z.conviction)})` : ''}${k ? ` · ${k}` : ''}`) }; }
  if (r.reason === 'ace' && r.ace) {
    const a = r.ace, c = fin(a.confidence) ? Math.round(+a.confidence) : null, k = risk(a.risk_codes);
    const team = r.guard?.team && typeof r.guard.team === 'object' ? Object.values(r.guard.team) : [];
    const no = team.filter(v => v && v.approve === false).length;
    const dw = r.insp?.live && r.insp.act === 'W' ? ' · 🔍 다인 🪝 대기 말함' : '';
    if (a.decision === 'BUY') return { st: 4, w: cut(`승우 사자 · 확신 ${c ?? '—'} < 기준 ${fin(need) ? Math.round(+need) : '—'}${dw}`) };
    if (no >= 2) return { st: 3, w: cut(`리스크팀 ${no}명 반대 → 승우 관망 (확신 ${c ?? '—'})${k ? ` · ${k}` : ''}${dw}`) };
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
  const s = gs.reduce((a, b) => a + b, 0), base = +row.ev - s;
  return row.raw ? `몫 합 ${sg(s)} − 비용 ${Math.abs(base).toFixed(2)} = ${sg(row.ev)}` : `몫 합 ${sg(s)} + 바탕 ${sg(base)} = ${sg(row.ev)}`;
}

// 줄에 쓸 최종 이유 (순수): 회의 통과(B) 후보는 회의 뒤 엔진 결과(out)로 (산 것 ✅ · 관문: …)
export function whyOf(row, out = null, at = 0) {
  if (!row) return { ...NO_WHY };
  if (row.o === 'B' && out && fin(out.at) && +out.at >= (+at || 0)) {
    if (BUY_OUT.has(out.r)) return { st: 5, w: /probe/.test(out.r) ? '🧪 맛보기로 산 것 ✅' : '산 것 ✅', buy: 1 };
    return { st: 5, w: cut(`관문: ${out.ko || out.r || '이유 기록 없음'}`) };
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
  return STEPS.map((s, i) => `${s} ${i < y.st ? '✓' : i === y.st ? (y.buy ? '✅' : y.st === 5 && row.o === 'B' && !out ? '…' : '✗') : '·'}`).join(' → ');
}
