// 📝 v228.291 스캘핑 계획표 + 블리츠가드 검사표 (v228.294 둘 다 도윤) + 리스크 위원회(태오·민호·서진) · 계획표·검사표는 말과 기록만 (막는 기준은 meetskills safety_check · hard4 · 엔진 한도 그대로) · AI 0원 · 새 요청 0
//  계획표 { tag, entry_ref, stop_ref, ready } · 검사표 { pass, max_stop_pct, block_reason } · 금액은 안 정함
const num = v => typeof v === 'number' && Number.isFinite(v), pos = v => (num(v) && v > 0 ? v : null), r2 = v => Math.round(v * 100) / 100;
export const MAX_STOP = 1.2, PLAN_KO = Object.freeze({ pullback: '눌림', breakout: '돌파', volume_spike: '거래량 급증' });
// 신호 이름 → 세 가지 꼬리표 (눌림·지지 | 돌파·강한 흐름 | 거래량·매수 쏠림)
export const planTag = code => { const c = String(code || ''); return /PB|PULL|DIP|BOUNCE|REV|OVERSOLD|SUPPORT/.test(c) ? 'pullback' : /BREAK|BRK|BO|HI20|SQUEEZE|SQZ/.test(c) ? 'breakout' : /VOL|WHALE|FLOW|IMB|TAPE|SURGE|BUY/.test(c) ? 'volume_spike' : 'breakout'; };
export function blitzPlan({ code, px, stop, ready = false } = {}) { const e = pos(px), s = pos(stop); return { tag: planTag(code), entry_ref: e, stop_ref: s, ready: !!(ready && e && s && s < e) }; }
// g: 검사에 걸린 것 { code, why } | null · sp: 손절 %
export function guardCard({ g = null, sp = null } = {}) { return { pass: !g, max_stop_pct: MAX_STOP, block_reason: g?.code || 'NONE', ...(num(sp) ? { stop_pct: r2(sp) } : {}) }; }
const w = v => (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : String(+v.toPrecision(4)));
export const planSay = c => `📝 계획: ${PLAN_KO[c.tag]}${c.entry_ref ? ` · ${w(c.entry_ref)}원에 들어감` : ''}${c.stop_ref ? ` · ${w(c.stop_ref)}원에 손절` : ''} · ${c.ready ? '준비됨' : '아직 준비 안 됨'}`;
export const guardSay = c => `🛡 스캘핑 검사 통과: 손절 −${c.stop_pct ?? '–'}% (한도 −${c.max_stop_pct}%) · 연패·하루 손실·30분 쉬기 괜찮음 · 가진 코인 아님 · 악재·추격·손익비·매도벽·잔량·그새 오른 값 괜찮음`;

// 🔥 태오(공격형 리스크) { vote: APPROVE|HOLD|REJECT, opp_note 25자 } (대표님 역할표 그대로) · 입력: 토론(강혁 확신·동헌 하락 위험) · 도윤·리스크팀 검사 결과 g · 최근 50건을 꼬리표별로 나눈 성적
//  의견만: 거절이어도 매수를 안 막고, 검사에서 막힌 매수도 못 풂
export const OPP = Object.freeze({ last: 50, min: 10, tail: 1 });
export const tagOf = code => (code === 'SW_HI20' ? 'swing' : planTag(code));
export function oppStat(trades, code, mode) {
  const by = new Map(); for (const t of Array.isArray(trades) ? trades : []) { const at = Date.parse(t?.at); if (!t?.ai?.mo || !t.ai.sg || (t.mode || 'dry') !== mode || t.gone || t.pct == null || !num(+t.pct) || !num(at)) continue; const k = t.pid || `${t.market}${t.at}`, g = by.get(k) || { at: 0, v: [], tag: tagOf(t.ai.sg) }; g.at = Math.max(g.at, at); g.v.push(+t.pct); by.set(k, g); }
  const tag = tagOf(code), L = [...by.values()].sort((a, b) => a.at - b.at).slice(-OPP.last).filter(g => g.tag === tag).map(g => g.v.reduce((a, b) => a + b, 0) / g.v.length); return { tag, n: L.length, avg: L.length ? r2(L.reduce((a, b) => a + b, 0) / L.length) : null, tail: L.filter(v => v >= OPP.tail).length };
}
export function oppCard({ st = {}, g = null, conv = null, risk = null } = {}) {
  const few = !(st.n >= OPP.min), good = num(conv) && num(risk) ? conv >= risk : null, tail = st.tail || 0;
  const vote = few ? (good === false ? 'HOLD' : 'APPROVE') : st.avg >= 0 ? 'APPROVE' : tail > 0 || good ? 'HOLD' : 'REJECT';
  const opp_note = (g && tail ? `막았지만 큰 수익 ${tail}번 나온 유형` : few ? `기록 ${st.n || 0}건 · ${good == null ? '더 모아야 함' : good ? '토론은 기회 쪽' : '토론은 위험 쪽'}` : vote === 'APPROVE' ? `평균 플러스 · 큰 수익 ${tail}번` : tail ? `평균 손해지만 큰 수익 ${tail}번` : vote === 'HOLD' ? '평균 손해지만 토론은 기회 쪽' : '평균 손해 · 큰 수익 없음').slice(0, 25);
  return { vote, opp_note, n: st.n || 0, avg: st.avg ?? null };
}
export const oppSay = c => `🔥 ${{ APPROVE: '✅ 승인', HOLD: '➖ 보류', REJECT: '❌ 거절' }[c.vote]} 의견 · ${c.opp_note} (의견만)`;

// 🧱 민호(보수형 리스크) { vote, brake_note 25자 } · 입력: 토론(강혁 확신·동헌 하락 위험·수수료) · 검사 결과 g · 남은 일일 한도(0~1) · 연패 감속 중인지
//  의견만: 점수·찬성표·금액에 안 들어감 · 태오와 둘 다 거절일 때만 승우 2차가 확신을 따져 봄
export const BRAKE = Object.freeze({ left: 0.2, leftLow: 0.5, risk: 0.6 });
export function brakeCard({ g = null, conv = null, risk = null, feeOk = null, left = null, slow = false } = {}) {
  const pc = num(left) ? Math.round(Math.max(0, left) * 100) : null, over = num(conv) && num(risk) && risk > conv;
  const [vote, brake_note] = g ? ['REJECT', '검사에서 걸림'] : num(left) && left <= BRAKE.left ? ['REJECT', `오늘 손실 한도 ${pc}%만 남음`] : feeOk === false ? ['REJECT', '수수료 0.18%를 못 넘음'] : over && risk >= BRAKE.risk ? ['REJECT', '떨어질 위험이 더 큼']
    : slow ? ['HOLD', '연속 손실이라 조심'] : num(left) && left <= BRAKE.leftLow ? ['HOLD', `오늘 손실 한도 ${pc}% 남음`] : over ? ['HOLD', '토론이 위험 쪽'] : ['APPROVE', '크게 걸리는 것 없음'];
  return { vote, brake_note: brake_note.slice(0, 25) };
}
// ⚖ 서진(중립 리스크) { gate_pass, adj_conf 0~1, reason 25자 } · 태오·민호 의견만 봄 (대표님 확정 표) · 둘 다 거절이면 통과 못 함 · 승우 2차가 고려함
export const RC_CUT = Object.freeze({ one: 0.3, hold: 0.1 });
export function gateCard({ op, bk, conv = null } = {}) {
  const v = [op?.vote, bk?.vote], rej = v.filter(x => x === 'REJECT').length, hold = v.filter(x => x === 'HOLD').length, miss = v.some(x => !x), cut = rej ? RC_CUT.one : hold ? RC_CUT.hold : 0;
  const reason = miss ? '의견이 모자람' : rej === 2 ? '둘 다 거절' : rej ? `${v[0] === 'REJECT' ? '태오' : '민호'}만 거절 · 확신 낮춤` : hold ? '보류가 섞임 · 확신 조금 낮춤' : '둘 다 승인';
  return { gate_pass: !miss && rej < 2, adj_conf: miss || !num(conv) ? null : rej === 2 ? 0 : r2(Math.max(0, Math.min(1, conv - cut))), reason: reason.slice(0, 25) };
}
const VK = { APPROVE: '✅ 승인', HOLD: '➖ 보류', REJECT: '❌ 거절' };
export const brakeSay = c => `🧱 ${VK[c.vote]} 의견 · ${c.brake_note} (의견만)`;
export const gateSay = c => `⚖ 정리: ${c.gate_pass ? '통과' : '통과 못 함'} 의견 · ${c.reason}${num(c.adj_conf) ? ` · 확신 ${c.adj_conf} (0~1)` : ''}${c.gate_pass ? '' : ' → 승우가 확신을 보고 정해요'}`;
// 오늘 손실 한도가 얼마나 남았나 (0~1) · 엔진 셈과 같은 식 · 못 읽으면 null
export function dayLeft(eng) { try { const base = +eng.st.day.startEquity || +eng.equity?.(), lim = base * eng.cfg.dailyLossPct / 100, v = (lim + (+eng.st.day.realized || 0) + (+eng.dayUnreal?.() || 0)) / lim; return num(v) ? Math.max(0, Math.min(1, v)) : null; } catch { return null; } }

// 🃏 승우 1차 { mode, action, confidence 0~1, tag, reason 25자 } · 2차 { final_approve, notional_krw, reason 25자 } (v228.292)
//  확신 = (찬성 비율 · 강혁 확신 · 1 − 동헌 하락 위험)의 평균 · 금액엔 안 씀 · 서진이 통과 못 함일 때만 따져 봄 (대표님: "그 결과 고려해")
export const ACE = Object.freeze({ gate: 0.5 });
export function aceFirst({ buy = false, swing = false, buys = null, conv = null, risk = null, code = '', why = '' } = {}) {
  const K = [num(buys) ? Math.min(1, buys / 3) : null, conv, num(risk) ? 1 - risk : null].filter(num), c = K.length >= 2 ? r2(Math.max(0, Math.min(1, K.reduce((a, b) => a + b, 0) / K.length))) : null;
  return { mode: buy ? (swing ? 'SWING' : 'SCALP') : 'SKIP', action: buy ? 'BUY' : 'SKIP', confidence: c, tag: buy ? (code === 'RS_BREAKOUT' ? 'rs_breakout' : planTag(code)) : 'NONE', reason: String(why).slice(0, 25) };
}
//  막는 것: 새 매수 멈춤 · 자리 참 (둘 다 주문 코드와 같은 기준) · 서진 통과 못 함 + 확신 0.5 미만 (모르면 미만으로 봄)
export function aceFinal({ a1 = null, rk = null, kill = false, slots = null, maxOpen = null, krw = 0 } = {}) {
  const no = (code, reason) => ({ final_approve: false, notional_krw: krw, reason: reason.slice(0, 25), code }), bad = rk?.gate_pass === false && /거절/.test(rk.reason || '');
  if (kill) return no('KILL', '새 매수 멈춤 중'); if (num(slots) && num(maxOpen) && maxOpen > 0 && slots > maxOpen) return no('MAX_OPEN', `자리 ${maxOpen}개가 다 참`);
  if (bad && !(a1?.confidence >= ACE.gate)) return no('RISK_GATE', '리스크팀 둘 다 거절 · 확신 낮음');
  return { final_approve: true, notional_krw: krw, reason: bad ? '둘 다 거절이지만 확신 높음' : '검열 통과' };
}
export const aceTag = t => ({ pullback: '눌림', breakout: '돌파', volume_spike: '거래량 급증', rs_breakout: '독립 강세' })[t] || '';
