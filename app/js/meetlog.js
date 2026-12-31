// 🗂 v228.18 회의 기록 줄 (말만 · 매매 결정은 안 바꿈 · AI 0원)
//  대표님: "다인이 매수 어케할지 분석하는거 로그가 안뜸 · 회의 여러번 하면 순서가 어케되는건지 모르겠네"
//  ① 회의 머리 줄: 🗂 오늘 회의 #N 시작 · 후보 2개 (헤데라 → 엑스알피) · 회의 번호는 KST 하루마다 1부터 (저장 'meetDayNo' · 서버 모드도 서버 페이지가 셈)
//  ② 후보 줄: ▶ 후보 1/2 헤데라 (점수 0.91)
//  ③ 다인 계획 줄: 결정·확신·가격(원)을 맨 앞 한 문장에 → 콘솔이 접어도 (첫 문장만 보임) 계획이 보임
//     예전엔 '📝 {AI 요약} (관망 · 확신 … · 손절 … · 목표 …)' 라서 접힌 줄엔 AI 요약 첫 문장만 보이고 계획 숫자는 ＋ 안에 숨었음
//  ④ 멈춘 이유: 다인 계획(새 길)에서 관망·대기면 '📝 다인 계획에서 관망으로 멈췄' (예전 도현 판정 글 대신)
import { load, save } from './store.js';

const KST = 9 * 3600e3;
export const kstDay = ms => new Date((Number.isFinite(+ms) ? +ms : Date.now()) + KST).toISOString().slice(0, 10);
export const ML = Object.freeze({ key: 'meetDayNo', names: 5 });

// 오늘(KST) 회의 번호: 다음 번호를 셈하고 저장 · 날이 바뀌면 1부터
export function meetNoNext(now = Date.now()) {
  const d = kstDay(now);
  let s = null; try { s = load(ML.key, null); } catch { s = null; }
  const n = (s && s.d === d && Number.isFinite(+s.n) ? +s.n : 0) + 1;
  try { save(ML.key, { d, n }); } catch { /* 번호만 · 저장 실패면 다음에 같은 번호일 수 있음 */ }
  return n;
}
export function meetNoNow(now = Date.now()) {
  let s = null; try { s = load(ML.key, null); } catch { s = null; }
  return s && s.d === kstDay(now) && Number.isFinite(+s.n) ? +s.n : 0;
}

const nm = c => String(c?.name || String(c?.market || '').replace(/^KRW-/, '') || '?');
// cands: 이번 회의 심사 후보 · lc: 그중 🤖 코드 점수 낮아 토론 안 할 후보 수 · top: 🗣 토론 항상 열기면 최대 심사 수 · tag: 🧾 M-12
export function meetHead(n, cands, { lc = 0, top = 0, tag = '' } = {}) {
  const cs = Array.isArray(cands) ? cands : [], k = cs.length;
  const no = `🗂 오늘 회의 #${n}${tag ? ` (${tag})` : ''}`;
  if (!k) return `${no} · 심사할 후보 없음`;
  if (lc >= k) return `${no} · 후보 ${k}개 모두 🤖 코드 점수 낮음 → 토론 없이 관망 (AI 0원)`;
  const names = cs.slice(0, ML.names).map(nm).join(' → ') + (k > ML.names ? ' …' : '');
  return `${no} 시작 · 후보 ${k}개${top && top < k ? ` (최대 ${top}개 심사)` : ''} (${names})`;
}
export const candHead = (i, k, c) => `▶ 후보 ${i}/${k} ${nm(c)} (점수 ${Number.isFinite(+c?.total) ? +c.total : '—'})`;

// 원 단위 가격 (큰 값은 반올림·쉼표 · 작은 코인은 유효숫자 4개)
export function won(v) {
  const x = +v;
  if (!Number.isFinite(x) || x <= 0) return '—';
  if (x >= 1000) return Math.round(x).toLocaleString('en-US');
  if (x >= 100) return String(+x.toFixed(1));
  return String(+x.toPrecision(4));
}
const DEC_KO = Object.freeze({ BUY: '매수', HOLD: '관망', WAIT: '🪝 대기' });
// 📝 다인 계획 한 줄: 머리 문장(결정·확신·진입·손절·목표·크기)이 먼저 · 그 뒤에 AI 요약
//  d: dainPlanOf 결과 { decision, entry, sp, tp, size, plan{stop_price,target_price} } · z: 판정 객체 (verdict · conviction · forced · summary)
export function planLine(name, d, z, px) {
  const dec = d?.decision === 'WAIT' ? DEC_KO.WAIT : z?.verdict === 'BUY' ? DEC_KO.BUY : DEC_KO.HOLD;
  const conf = Number.isFinite(+z?.conviction) && z?.conviction !== null ? `${Math.round(+z.conviction)}%` : '—';
  const at = d?.decision === 'WAIT' ? (+d.entry > 0 ? `대기 ${won(d.entry)}원 (현재가 ${won(px)}원)` : `대기 가격은 코드 대기 작전 (현재가 ${won(px)}원)`) : `진입 ${won(px)}원`; // 🔧 v228.21 AI 대기 가격이 범위 밖(entry 없음)이면 '진입 현재가' 아님
  const head = `📝 ${name} 다인 계획: ${dec}${z?.forced ? ' (⚖ 근거 없는 반대라 매수로)' : ''} · 확신 ${conf} · ${at} · 손절 ${won(d?.plan?.stop_price)}원(−${d?.sp ?? '—'}%) · 목표 ${won(d?.plan?.target_price)}원(+${d?.tp ?? '—'}%) · 크기 ×${d?.size ?? '—'}`;
  const sm = String(z?.summary || '').replace(/^📝\s*/, '').trim();
  return sm && !/^다인 계획: (BUY|HOLD|WAIT)$/.test(sm) ? `${head}. ${sm}` : head;
}
// 📝 다인 계획 AI 를 못 쓴 줄 (코드 계획 숫자를 원으로)
export function planFbLine(name, why, base, px, fast) {
  const p = +px, s = +base?.stop_price, t = +base?.target_price;
  const sp = p > 0 && s > 0 ? +((1 - s / p) * 100).toFixed(2) : '—', tp = p > 0 && t > 0 ? +((t / p - 1) * 100).toFixed(2) : '—';
  const w = String(why ?? '').replace(/[.!?]+/g, ' ').replace(/\s+/g, ' ').trim() || '이유 모름'; // 🔧 v228.21 이유(오류 글)의 '. ' 에서 접힌 줄이 끊겨 코드 계획 가격이 숨지 않게
  return `📝 ${name} 다인 계획 AI 못 씀 (${w}) → 코드 계획: 현재가 ${won(p)}원 · 손절 ${won(s)}원(−${sp}%) · 목표 ${won(t)}원(+${tp}%) · ${fast ? '승우가 계획을 직접 봐요' : '승우가 토론을 직접 봐요'}`;
}

// 앞 후보가 멈춘 이유 (다음 후보 줄 앞에) · r: 심사 결과 또는 { name, reason }
export const STOP_TXT = Object.freeze({ lowcut: '🤖 코드 점수가 기준 이하라 AI 없이 관망했', orc: '🔮 다인 거절 예측으로 토론 없이 관망했', error: '🩹 AI 오류로 심사하지 못했', zocap: '🧑‍⚖️ 승우 한도 · 다인 확실 아님이라 건너뛰었', pskip: '🚦 어차피 못 사서 건너뛰었', shake: '🚧 흔들림 손절 확률이 높아 건너뛰었', zen: '다인 판정에서 멈췄', guard: '리스크 검토에서 멈췄', risk: '🛡 리스크 팀·코드 바닥에서 멈췄', ace: '승우 최종 판정에서 멈췄', insp: '🔍 감사관 다인이 걸렀' });
export function stopWhy(r) {
  if (!r) return '통과하지 못했';
  if (r.reason === 'zen' && (r.zen?.dain || r.zen?.zo)) {
    if (!r.zen?.dain) return '📝 다인 계획 없이 멈췄';
    return r.zen.wait ? '📝 다인 계획에서 🪝 대기로 멈췄' : r.decision === 'AVOID' ? '📝 다인 계획에서 피함으로 멈췄' : '📝 다인 계획에서 관망으로 멈췄';
  }
  return STOP_TXT[r.reason] || '통과하지 못했';
}
