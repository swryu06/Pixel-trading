// 🏛 v228.292 매도 회의: 강혁·동헌 토론 → 도윤(스캘핑 데스크) → 태오·민호·서진 → 승우 1차·2차 · 모두 순수 계산 (AI 0원 · 통신 없음)
//  여기서는 판정만 냄: 실제로 파는 곳은 meetone.js 한 군데뿐 · 하드 손절(−1.2%)·목표가·시간 정리는 예전 코드가 회의를 안 기다리고 먼저 집행
//  모르는 값은 0 으로 안 바꾸고 결측 (결측이면 유지 쪽)
const num = v => typeof v === 'number' && Number.isFinite(v), pos = v => (num(v) && v > 0 ? v : null), r2 = v => Math.round(v * 100) / 100, cl1 = v => Math.max(0, Math.min(1, v)), avg = L => L.reduce((a, b) => a + b, 0) / L.length, cut = (s, n) => String(s).slice(0, n), sg = v => `${v > 0 ? '+' : ''}${r2(v)}%`;
export const SR = Object.freeze({ cost: 0.18, hard: -1.2, peak: 0.6, stallMin: 20, flat: 0.3, btc5: -0.7, btc60: -1.5, slip: 0.05, thin: 0.2, risk: 0.6 });
const riskOf = ({ tv, dv, nv, vv } = {}) => { const K = [tv?.score, dv?.score, vv?.score].filter(num).map(v => (1 - v) / 2); if (nv?.tag === 'NEG' && num(nv.impact)) K.push(nv.impact); return K.length >= 2 ? r2(cl1(avg(K))) : null; };
// 강혁: 네 명 말에 있는 것만 씀 · hold_invalid(보유 이유가 깨지는 값)는 손절선이 아님: 손절선보다 아래면 비움
export function bullExit({ cards = {}, entry, px, net = null } = {}) {
  const { tv, dv, nv, vv } = cards || {}, T = [tv?.score > 0 && '차트 상승', dv?.liq_state === 'HEALTHY' && '팔기 쉬움', nv?.tag === 'POS' && '호재', vv?.regime === 'NEUTRAL' && vv.score > 0 && '심리 좋음'].filter(Boolean), r = riskOf(cards), hard = pos(entry) ? entry * (1 + SR.hard / 100) : null, sup = pos(tv?.sup), res = pos(tv?.res);
  return { hold_thesis: cut(T.length ? `${T.slice(0, 3).join('·')}${num(net) ? ` · 지금 ${sg(net)}` : ''}` : '버틸 근거가 약함', 30), target_ref: res && pos(px) && res > px ? res : null, hold_invalid: sup && hard && sup > hard && sup < px ? sup : null, conv: r == null ? null : r2(1 - r) };
}
// 동헌: 강혁 말에서 가장 약한 곳 · 수익 반납 · 수수료
export function bearExit({ cards = {}, bull = {}, px, net = null, peak = null, gain = null, heldMs = null } = {}) {
  const { tv, dv, nv, vv } = cards || {}, room = bull?.target_ref && pos(px) ? (bull.target_ref / px - 1) * 100 : null, back = num(peak) && num(gain) && peak >= SR.peak ? cl1((peak - gain) / peak) : null, r0 = riskOf(cards), K = [r0, back].filter(num), min = num(heldMs) ? Math.round(heldMs / 60e3) : null;
  const w = nv?.tag === 'NEG' ? '악재 기사가 나왔음' : tv?.exit_bias === 'EXIT' ? tv.reason : back != null && back >= 0.5 ? `최고 ${sg(peak)}에서 절반 넘게 반납` : dv?.liq_state === 'DRYING' ? `${dv.reason} · 늦으면 팔기 어려움` : vv?.regime === 'OVERHEAT' || vv?.regime === 'PANIC' ? vv.reason : num(room) && room <= SR.cost ? `위로 ${r2(room)}%뿐 · 수수료도 안 됨` : num(net) && net > 0 && net < SR.thin ? '수수료 빼면 거의 안 남음' : min != null && min >= SR.stallMin && num(gain) && Math.abs(gain) < SR.flat ? `${min}분째 제자리` : bull?.hold_invalid == null ? '받쳐 주는 값이 안 보임' : '뚜렷한 약점은 없음';
  return { exit_counter: cut(w, 30), giveback_risk: K.length ? r2(Math.max(...K)) : null, fee_ok: num(net) ? net > 0 : null };
}
// 도윤: 정리 꼬리표 · 실제로 팔릴 값(살 사람 값에서 미끄러짐까지 뺌) · 강제 청산 이유 · left: 남은 일일 한도 0~1
export function deskExit({ gain = null, net = null, peak = null, heldMs = null, str = null, btc5 = null, btc60 = null, left = null, target = false, bid = null, strong = false } = {}) {
  const block_reason = num(gain) && gain <= SR.hard ? 'HARD_STOP' : num(left) && left <= 0 ? 'DAILY_LIMIT' : num(btc5) && num(btc60) && btc5 <= SR.btc5 && btc60 <= SR.btc60 ? 'BTC_DROP' : 'NONE', force_exit = block_reason !== 'NONE';
  const rev = (num(peak) && num(gain) && peak >= SR.peak && gain <= peak / 2) || (num(str) && str < 60 && num(net) && net < 0) || strong, exit_tag = target ? 'tp_hit' : rev ? 'reversal' : num(heldMs) && heldMs >= SR.stallMin * 60e3 && num(gain) && Math.abs(gain) < SR.flat ? 'stagnant' : 'HOLD', exec_ref = pos(bid) ? bid * (1 - SR.slip / 100) : null;
  return { exit_tag, exec_ref, ready: !!exec_ref && (force_exit || exit_tag !== 'HOLD'), force_exit, block_reason };
}
// 태오: 큰 수익을 너무 일찍 자르나 · 민호: 수익 반납·수수료·정체 · { vote, note 25자 }
const V = (vote, note) => ({ vote, note: cut(note, 25) });
export function riskyExit({ bull, bear, net = null, heldMs = null } = {}) {
  const c = bull?.conv, r = bear?.giveback_risk; if (!num(net) || !num(c) || !num(r)) return V('HOLD', '자료가 모자라 기다림'); if (net > 0) return r < SR.risk ? V('HOLD', '번 상태 · 더 오를 자리 남김') : V('TRIM', '번 상태지만 반납 위험 큼');
  return r >= SR.risk ? V('EXIT', '손해인데 오를 근거 약함') : num(heldMs) && heldMs < 10 * 60e3 ? V('HOLD', '산 지 얼마 안 됨') : V('HOLD', '아직 기회가 남음');
}
export function safeExit({ bull, bear, net = null, gain = null, peak = null, tag = 'HOLD' } = {}) {
  const r = bear?.giveback_risk; if (!num(net) || !num(gain)) return V('HOLD', '자료가 모자람'); if (num(peak) && peak >= SR.peak && gain <= peak / 2) return V('EXIT', `최고 ${sg(peak)}에서 절반 반납`);
  if (net < 0 && num(r) && r >= SR.risk) return V('EXIT', '손해인데 위험이 더 큼'); if (tag === 'stagnant') return V('TRIM', '오래 제자리 · 수수료만 나감'); if (net > 0 && net < SR.thin) return V('TRIM', '수수료 빼면 거의 안 남음'); if (num(r) && num(bull?.conv) && r > bull.conv) return V('TRIM', '위험이 확신보다 큼'); return V('HOLD', '급하게 팔 이유 없음');
}
// 서진: 태오·민호만 봄 · 직접 팔 힘은 없고 승우가 참고함
const W = { HOLD: 0, TRIM: 1, EXIT: 2 };
export function neutralExit({ ro, rs } = {}) {
  const a = W[ro?.vote], b = W[rs?.vote]; if (a == null || b == null) return { conclusion: 'HOLD', adj_conf: null, reason: '의견이 모자람' }; const s = a + b, d = Math.abs(a - b);
  return { conclusion: s === 4 ? 'EXIT' : s >= 2 ? 'EXIT_SOON' : 'HOLD', adj_conf: [0.9, 0.6, 0.3][d], reason: cut(s === 4 ? '둘 다 정리' : d === 2 ? '둘이 정반대' : s >= 2 ? '정리 쪽으로 기욺' : s ? '한 명만 조심' : '둘 다 유지', 25) };
}
// 승우 1차 · out: 분석팀 정리 표 · base: 예전부터 있던 판결(큰 악재·세 명 정리·20분 두 번째·목표가) · 도윤 강제면 유지 금지 · 2:2 는 서진이 '정리'일 때만 팖
export function aceExit({ out = 0, base = 'KEEP', why = '', desk = {}, rn = {}, bull = {}, bear = {}, sig = '', mode = 'SCALP' } = {}) {
  const ty = desk.exit_tag === 'tp_hit' ? 'tp' : sig === 'JH_TTL_STALL' || desk.exit_tag === 'stagnant' ? 'stagnant' : 'reversal', FK = { HARD_STOP: '손절 한도에 닿음', BTC_DROP: '비트코인 급락', DAILY_LIMIT: '오늘 손실 한도 도달' };
  const [go, reason] = desk.force_exit ? [1, `강제: ${FK[desk.block_reason]}`] : base === 'EXIT_ALL' || base === 'PARTIAL_SELL' ? [1, why] : out >= 3 ? [1, `정리 ${out}명`] : out === 2 && rn.conclusion === 'EXIT' ? [1, '2:2 · 리스크팀 둘 다 정리'] : [0, out === 2 ? '2:2 · 리스크팀 정리 아님' : why || `유지 ${4 - out}명`];
  const K = (go ? [out / 4, bear.giveback_risk, rn.conclusion === 'EXIT' ? rn.adj_conf : null] : [(4 - out) / 4, bull.conv, rn.conclusion === 'HOLD' ? rn.adj_conf : null]).filter(num);
  return { action: go ? 'EXIT' : 'HOLD', exit_type: !go ? 'NONE' : desk.force_exit || /악재/.test(reason) ? 'manual' : base === 'PARTIAL_SELL' ? 'tp' : ty, confidence: r2(cl1(avg(K))), reason: cut(reason, 25), mode };
}
// 승우 2차 · 전량 (절반 익절이면 meetone 이 exit_all 을 false 로) · 이미 다른 코드가 팔고 있거나 보유가 없으면 안 팖 (두 번 안 팖)
export function pmExit({ a1, desk = {}, open = true, closing = false } = {}) {
  const o = (final_exit, reason) => ({ final_exit, exit_all: true, reason: cut(reason, 25) }); if (!open) return o(false, '이미 판 코인'); if (closing) return o(false, '다른 코드가 파는 중'); return desk.force_exit || a1?.action === 'EXIT' ? o(true, a1?.reason || '강제 청산') : o(false, a1?.reason || '유지');
}
// 승우 선택지 5개 모두 실전 (v228.294 절반 익절도 · 대표님 결정) · shadow_action: 절반 익절을 하려 했지만 금액이 작거나 이미 한 번 해서 못 한 것
//  절반 익절: 번 상태 · 강제 아님 · ① 3명 정리인데 약한 신호 ② 안 파는 판결인데 서진이 '곧 정리'
export const trimWant = ({ act, more = 0, net = null, desk = {}, rn = {} } = {}) => !desk.force_exit && num(net) && net > 0 && !more && (act === 'PARTIAL_SELL' || (act !== 'EXIT_ALL' && rn.conclusion === 'EXIT_SOON'));
//  act: 실제로 할 일 · half: 예전 판결이 '반만 팔기'였나 · stop: 이번에 올릴 손절선 · be: 본전 값
export const CHOICE = Object.freeze({ SELL_ALL: '전량 매도', TRAILING: '추적 손절', BREAKEVEN_STOP: '본전 손절', HOLD: '유지', TRIM_50: '절반 익절' });
export function aceChoice({ act, stop = null, be = null, half = false, net = null, desk = {}, rn = {} } = {}) {
  const choice = act === 'PARTIAL_SELL' ? 'TRIM_50' : act === 'EXIT_ALL' ? 'SELL_ALL' : act === 'TRAIL_STOP' || act === 'HOLD_BEYOND_TP' ? 'TRAILING' : act === 'RAISE_STOP' || (num(stop) && num(be) && stop >= be) ? 'BREAKEVEN_STOP' : 'HOLD';
  return { choice, shadow_action: choice !== 'TRIM_50' && !desk.force_exit && num(net) && net > 0 && (half || (choice !== 'SELL_ALL' && rn.conclusion === 'EXIT_SOON')) ? 'TRIM_50' : null };
}
// 전부 한 번에 · s: { entry, px, gain, net, peak, heldMs, btc5, btc60, left, target, strong, sig } · x: 받아 둔 { str, bid }
export function roomOf({ cards, s = {}, out = 0, base = 'KEEP', why = '' } = {}) {
  const c = cards || {}, bl = bullExit({ cards: c, entry: s.entry, px: s.px, net: s.net }), br = bearExit({ cards: c, bull: bl, px: s.px, net: s.net, peak: s.peak, gain: s.gain, heldMs: s.heldMs }), ds = deskExit({ ...s, str: c.x?.str, bid: c.x?.bid }), ro = riskyExit({ bull: bl, bear: br, net: s.net, heldMs: s.heldMs }), rs = safeExit({ bull: bl, bear: br, net: s.net, gain: s.gain, peak: s.peak, tag: ds.exit_tag }), rn = neutralExit({ ro, rs }), a1 = aceExit({ out, base, why, desk: ds, rn, bull: bl, bear: br, sig: s.sig });
  return { bl, br, ds, ro, rs, rn, a1 };
}
// 비트코인 1시간 등락 (엔진이 적어 둔 값 · 50분보다 짧으면 모름)
export function btc60Of(hist, now = Date.now()) { const H = (Array.isArray(hist) ? hist : []).filter(x => x?.[0] <= now && x[1] > 0), a = H.find(x => now - x[0] >= 50 * 60e3), z = H.at(-1); return a && z && now - z[0] < 180e3 ? r2((z[1] / a[1] - 1) * 100) : null; }
const w = v => (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : String(+v.toPrecision(4))), VK = { HOLD: '유지', TRIM: '일부 정리', EXIT: '정리', EXIT_SOON: '곧 정리' }, TK = { tp_hit: '목표 도달', stagnant: '정체', reversal: '꺾임', HOLD: '유지' };
export function roomSay(name, R) {
  const { bl, br, ds, ro, rs, rn } = R; return [['BULL', `${name} 보유: ${bl.hold_thesis}${bl.target_ref ? ` · 위 ${w(bl.target_ref)}원` : ''}${bl.hold_invalid ? ` · ${w(bl.hold_invalid)}원 깨지면 보유 이유 없음` : ''}`], ['BEAR', `${name} 반박: ${br.exit_counter}${br.giveback_risk == null ? '' : ` · 위험 ${br.giveback_risk}`}${br.fee_ok === false ? ' · 수수료 빼면 손해' : ''}`],
    ['BGRD', `${name}: ${ds.force_exit ? '🚨 강제 청산' : TK[ds.exit_tag]}${ds.exec_ref ? ` · 팔면 약 ${w(ds.exec_ref)}원` : ''}`], ['AGGR', `${name}: ${VK[ro.vote]} · ${ro.note}`], ['CONS', `${name}: ${VK[rs.vote]} · ${rs.note}`], ['NEUT', `${name}: 결론 ${VK[rn.conclusion]} · ${rn.reason}`]];
}
