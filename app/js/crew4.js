// 🪑 v228.281 매수 회의 4인 판정 (순수 계산 · AI 0번 · 주문 없음)
//  A 민재: 4시간·하루 기울기 + 20일 최고가까지 거리   B 재윤: 호가 차이·상위 5호가 쏠림·5분 체결강도·깊이
//  C 영민: 흔들림·1시간 급등·기대폭(ATR)              D 기찬: 막기만 (유의·급락·쉬는 시간·악재)
//  서로 다른 숫자만 봄: 시완 신호가 쓰는 5분 이평선·1시간 추세·RSI·60초 체결은 여기서 안 씀
//  표: 1 찬성 · 0 보류 · −1 반대 · null 결측(0 으로 안 바꿈 → 찬성으로 못 셈) · veto: 바로 안 삼
const num = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100, arr = v => (Array.isArray(v) ? v : []), avg = v => v.reduce((a, x) => a + x, 0) / v.length;
const sg = v => `${v > 0 ? '+' : ''}${r2(v)}%`, frz = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') frz(v); return Object.freeze(o); };
export const C4 = frz({
  a: { n: 5, up4: 0.3, up1: 0.5, near: -5, far: -25, days: 20 },
  b: { spread: 0.25, buy: 110, sell: 70, ok: -0.1, bad: -0.3, depth: 3e6, thin: 6e5, lv: 5, winMs: 300e3, min: 10 },
  c: { shake: 35, hot: 3, max: 6, good: 0.54, low: 0.36 /* 왕복 비용 0.18% 의 3배 · 2배 */, crowdUp: 1.5 /* 커뮤니티 과열은 1시간에 이만큼 오른 뒤만 (3%부터는 어차피 반대) */, surge: 5, rank: 3, greed: 80 },
  d: { r5: -3 },
  q: { buys: 2, sum: 0.8, alt: 0.7, w: 0.5 },
  freshMs: 15e3, againMs: 30 * 60e3, stopMs: 30 * 60e3, histMs: 10 * 60e3, btcMs: 30 * 60e3, btcDays: 50,
});
export const KEY4 = Object.freeze(['TARO', 'DIANA', 'VIBE', 'NOVA']); // A · B · C · D
const V = (who, vote, why, o = {}) => ({ who, vote, why, veto: null, miss: [], ...o }), lost = o => Object.entries(o).filter(([, v]) => !num(v)).map(([k]) => k);

// ── A 민재: 구조·추세 ── c4: 닫힌 4시간봉 종가 · d1: 닫힌 하루봉 [고가, 종가] (모두 오래된 것 먼저)
export const slope = (c, n = C4.a.n) => { const x = arr(c).filter(v => num(v) && v > 0); return x.length >= n * 2 && x.length === arr(c).length ? r2((avg(x.slice(-n)) / avg(x.slice(-2 * n, -n)) - 1) * 100) : null; };
export function crewA({ px, c4, d1 } = {}) {
  const C = C4.a, D = arr(d1), H = D.slice(-C.days).map(x => x?.[0]), s4 = slope(c4), s1 = slope(D.map(x => x?.[1])), hi = H.length === C.days && H.every(v => num(v) && v > 0) ? Math.max(...H) : null, gap = num(px) && px > 0 && hi ? r2((px / hi - 1) * 100) : null, miss = lost({ s4, s1, gap }), x = { s4, s1, gap };
  if (miss.length) return V('TARO', null, '4시간·하루 봉을 다 못 읽음', { miss, x });
  const t = `4시간 ${sg(s4)} · 하루 ${sg(s1)} · 20일 최고가 ${sg(gap)}`;
  return V('TARO', s4 >= C.up4 && s1 >= C.up1 && gap >= C.near ? 1 : (s4 <= -C.up4 && s1 <= -C.up1) || gap <= C.far ? -1 : 0, t, { x });
}
// 📐 v228.289 민재 차트 카드 (기록·말만 · 표와 합계에는 안 씀 · 이미 받은 봉으로만 셈 → 새 요청 0)
//  tf: 1분·5분·1시간·4시간·하루 방향 1|0|-1|null 모름 · mx: 회의 자료의 봉 숫자(mxOf) · mo: 1시간 변화 % · 시간대 3개 이상 알아야 방향을 냄
const dirS = (v, th) => (num(v) ? (v >= th ? 1 : v <= -th ? -1 : 0) : null), TF5 = frz([['m1', '1분'], ['m5', '5분'], ['h1', '1시간'], ['h4', '4시간'], ['d1', '하루']]);
export function taroCard({ px, a = {}, d1, mx, mo, up50 = null } = {}) {
  const m = mx || {}, e = u => (num(m['e' + u]) ? m['e' + u] : num(m['s' + u]) ? (m['s' + u] ? 1 : -1) : null), tf = { m1: e(1), m5: e(5), h1: e(60) ?? dirS(mo, 0.3), h4: dirS(a?.s4, C4.a.up4), d1: dirS(a?.s1, C4.a.up1) }, K = TF5.filter(([k]) => num(tf[k])), ok = num(px) && px > 0;
  const L = [...arr(m.h15), ...arr(m.h60), ...arr(d1).slice(-C4.a.days).map(x => x?.[0])].filter(v => num(v) && v > 0), res = ok && L.some(v => v > px) ? Math.min(...L.filter(v => v > px)) : null, sup = ok && num(m.sup) && m.sup > 0 && m.sup < px ? m.sup : null;
  const key = res == null ? sup : sup == null ? res : res - px <= px - sup ? res : sup, score = K.length >= 3 ? r2(avg(K.map(([k]) => tf[k]))) : null, bias = score == null ? null : score >= 0.3 ? 'BULL' : score <= -0.3 ? 'BEAR' : 'FLAT', vol = num(m.v5) ? m.v5 : null;
  const n = s => K.filter(([k]) => tf[k] === s).length, reason = score == null ? '봉 자료 모자람' : `${n(1)}곳 상승 ${n(-1)}곳 하락${vol == null ? '' : ` 거래 ${Math.round(Math.min(vol, 99) * 10) / 10}배`}`.slice(0, 20);
  return { bias, score, key_level: key, reason, tf, sup, res, vol, mo: num(mo) ? mo : null, btc50: up50 == null ? null : up50 ? 1 : 0 };
}
const ROW = { BULL: '상승', BEAR: '하락', FLAT: '보합' };
export const taroSay = c => (c?.bias ? ` · 차트 ${ROW[c.bias]}${num(c.key_level) ? ` · 핵심 가격 ${c.key_level >= 100 ? Math.round(c.key_level).toLocaleString('ko-KR') : +c.key_level.toPrecision(4)}원` : ''} (${c.reason})` : '');
// ── B 재윤: 체결·호가 ── ob: { a: [[값, 원]], b: [[값, 원]], sp } · str: 5분 체결강도 (산 돈 ÷ 판 돈 × 100)
export function strOf(ticks, now = Date.now(), C = C4.b) { let b = 0, s = 0, n = 0; for (const k of arr(ticks)) { const t = +k?.timestamp, v = +k?.trade_price * +k?.trade_volume; if (!(t > now - C.winMs) || t > now + 5e3 || !(v > 0)) continue; n++; if (k.ask_bid === 'BID') b += v; else if (k.ask_bid === 'ASK') s += v; } return n >= C.min && b + s > 0 ? (s > 0 ? Math.min(999, Math.round(b / s * 100)) : 999) : null; }
export function crewB({ ob, str } = {}) {
  const C = C4.b, k = S => { const x = arr(S).slice(0, C.lv).map(u => u?.[1]); return x.length && x.every(v => num(v) && v >= 0) ? x.reduce((a, v) => a + v, 0) : null; }, a = k(ob?.a), b = k(ob?.b), sp = num(ob?.sp) ? ob.sp : null, imb = num(a) && num(b) && a + b > 0 ? r2((b - a) / (a + b)) : null, dep = num(a) && num(b) ? Math.min(a, b) : null, x = { sp, imb, str: num(str) ? str : null, dep };
  if (num(sp) && sp > C.spread) return V('DIANA', -1, `호가 차이 ${r2(sp)}% (${C.spread}% 초과)`, { veto: 'SPREAD_WIDE', x });
  const miss = lost(x), t = `체결강도 ${x.str ?? '–'} · 쏠림 ${imb ?? '–'} · 깊이 ${num(dep) ? `${Math.round(dep / 1e4).toLocaleString('ko-KR')}만원` : '–'}`; if (miss.length) return V('DIANA', null, t, { miss, x });
  return V('DIANA', imb <= C.bad || str <= C.sell || dep < C.thin ? -1 : str >= C.buy && imb >= C.ok && dep >= C.depth ? 1 : 0, t, { x });
}
// 🏥 v228.289 재윤 체력 카드 (기록·말만 · 표와 합계에는 안 씀 · 이미 받은 값만 → 새 요청 0) · val: 24시간 거래대금 원 · cap: 시가총액 억원 · warn: 유의 목록 글 ('' 괜찮음)
//  다섯 가지(거래대금·깊이·호가 차이·시가총액·체결강도)를 좋음 1 · 보통 0 · 나쁨 -1 로 평균 · 3가지 이상 알아야 냄 · 유의 종목이면 무조건 WEAK
export const HL = frz({ val: [2e9, 1e10], cap: [1000, 10000], sp: [0.1, 0.25] });
export function dianaCard({ val, cap, b = {}, warn } = {}) {
  const C = C4.b, x = b || {}, pos = v => (num(v) && v > 0 ? v : null), g = (v, [lo, hi]) => (v == null ? null : v >= hi ? 1 : v < lo ? -1 : 0), V0 = pos(val), cp = pos(cap), sp = num(x.sp) ? x.sp : null, dep = num(x.dep) ? x.dep : null, str = num(x.str) ? x.str : null;
  const bad = typeof warn !== 'string' || /못 읽음/.test(warn) ? null : !!warn, pt = { val: g(V0, HL.val), dep: g(dep, [C.thin, C.depth]), sp: sp == null ? null : sp > HL.sp[1] ? -1 : sp <= HL.sp[0] ? 1 : 0, cap: g(cp, HL.cap), str: str == null ? null : str >= C.buy ? 1 : str <= C.sell ? -1 : 0 }, K = Object.values(pt).filter(num);
  const score = K.length >= 3 ? r2(avg(K)) : null, health = bad ? 'WEAK' : score == null ? null : score > 0 ? 'STRONG' : 'WEAK', liq = sp == null || dep == null || V0 == null ? null : sp <= HL.sp[1] && dep >= C.thin && V0 >= HL.val[0];
  const KO = { val: '거래대금', dep: '호가 깊이', sp: '호가 차이', cap: '시총', str: '체결' }, lo = Object.keys(pt).filter(k => pt[k] === -1).map(k => KO[k]);
  return { health, score, liq_ok: liq, reason: (bad ? '유의 종목' : score == null ? '자료 모자람' : lo.length ? `${lo.slice(0, 2).join('·')} 약함` : '약한 곳 없음').slice(0, 20), pt, val: V0, cap: cp, warn: bad == null ? null : bad ? 1 : 0 };
}
export const dianaSay = c => (c?.health ? ` · 체력 ${c.health === 'STRONG' ? '튼튼' : '약함'}${c.val ? ` · 하루 거래 ${Math.round(c.val / 1e8).toLocaleString('ko-KR')}억` : ''}${c.cap ? ` · 시총 ${Math.round(c.cap).toLocaleString('ko-KR')}억` : ''} (${c.reason})` : '');
// ── C 영민: 변동성·과열 ── pn: 흔들림 손절 확률 % · up60: 1시간 % · atr15: 15분 ATR % → 1시간 기대폭 = ATR × 2 (√4)
//  🗣 커뮤니티: 합계에 점수로 안 들어감 · 이미 오른 뒤 글·인기 검색·탐욕이 과열이면 찬성만 보류로 낮춤 (약세 글·투표는 기록만 · 모르면 그대로)
export function crowdHot(c = {}, up60 = null, C = C4.c) { if (!num(up60) || up60 < C.crowdUp || !c) return ''; return num(c.surge) && c.surge >= C.surge ? `글이 ${c.surge}배로 몰림` : num(c.rank) && c.rank <= C.rank ? `인기 검색 ${c.rank}위` : num(c.fg) && c.fg >= C.greed ? `극단적 탐욕 ${c.fg}` : ''; }
export function crewC({ pn, up60, atr15, crowd = '' } = {}) {
  const C = C4.c, exp = num(atr15) && atr15 > 0 ? r2(atr15 * 2) : null, x = { pn: num(pn) ? pn : null, up60: num(up60) ? up60 : null, exp };
  if (num(pn) && pn >= C.shake) return V('VIBE', -1, `흔들림 손절 확률 ${Math.round(pn)}% (${C.shake}% 이상)`, { veto: 'SHAKE_HIGH', x });
  if (num(up60) && up60 >= C.max) return V('VIBE', -1, `1시간 ${sg(up60)} 이미 급등`, { veto: 'CHASE', x });
  const miss = lost(x), t = `1시간 ${num(up60) ? sg(up60) : '–'} · 기대폭 ${exp ?? '–'}% · 흔들림 ${num(pn) ? `${Math.round(pn)}%` : '–'}`; if (miss.length) return V('VIBE', null, t, { miss, x });
  const v = up60 >= C.hot || exp < C.low ? -1 : exp >= C.good ? 1 : 0; return v === 1 && crowd ? V('VIBE', 0, `${t} · 커뮤니티 과열이라 찬성 대신 보류 (${crowd})`, { x, cooled: 1 }) : V('VIBE', v, t, { x });
}
// 🌡 v228.290 영민 심리 카드 (기록·말만 · 표는 crewC 그대로 · 새 요청 0) · hot: crowdHot 글 ('' 과열 아님) · c: { fg 공포·탐욕, surge 글 배수, rank 인기 검색, bear 약세 글 %, up 투표 오름 % }
//  score: 군중이 얼마나 뜨거운가 (−1 얼어붙음 ~ 1 달아오름) · 아는 것만 평균 · 2가지 이상 알아야 냄 · cooled: 이번에 찬성을 보류로 낮췄나
export function vibeCard({ c = {}, up60 = null, hot = '', cooled = 0 } = {}) {
  const q = c || {}, cl = v => Math.max(-1, Math.min(1, v)), pc = v => num(v) && v >= 0 && v <= 100, K = [pc(q.fg) && cl((q.fg - 50) / 50), num(up60) && cl(up60 / C4.c.hot), num(q.surge) && q.surge >= 0 && cl((q.surge - 1) / (C4.c.surge - 1)), pc(q.up) && cl((q.up - 50) / 50), pc(q.bear) && cl(-q.bear / 50)].filter(num);
  const score = K.length >= 2 ? r2(avg(K)) : null, regime = hot ? 'OVERHEAT' : !pc(q.fg) && score == null ? null : pc(q.fg) ? (q.fg >= 75 ? 'GREED' : q.fg <= 25 ? 'FEAR' : 'NEUTRAL') : 'NEUTRAL';
  return { regime, score, reason: (regime === 'OVERHEAT' ? '오른 뒤 군중이 몰림' : regime === 'GREED' ? '시장이 탐욕 상태' : regime === 'FEAR' ? '시장이 공포 상태' : regime ? '치우침 없음' : '심리 자료 모자람').slice(0, 20), ...(cooled ? { cooled: 1 } : {}) };
}
const RG = { OVERHEAT: '과열', GREED: '탐욕', FEAR: '공포', NEUTRAL: '중립' };
export const vibeSay = c => (c?.regime ? ` · 심리 ${RG[c.regime]}` : '');
// ── D 기찬: 막기만 ── 🪙 v228.287 비트코인은 안 봄 (대표님: 50일 평균·15분 급락 모두 뺌) · 그 코인 것만
export function crewD({ warn = '', bad = '', r5, stopCool = false, again = false, cool = false } = {}) {
  const C = C4.d, x = { r5: num(r5) ? r5 : null }, no = (c, w) => V('NOVA', -1, w, { veto: c, x });
  if (warn) return no('WARNING', warn); if (bad) return no('BAD_NEWS', bad);
  if (num(r5) && r5 <= C.r5) return no('CRASH', `5분 ${sg(r5)} 급락`);
  if (stopCool) return no('STOP_COOL', '이 코인 손절 뒤 30분 쉼'); if (again) return no('REENTRY', '이 코인을 산 지 30분이 안 됨'); if (cool) return no('COOLDOWN', '같은 신호 쉬는 시간');
  const miss = lost({ r5: x.r5 }); if (miss.length) return V('NOVA', null, '급락 여부를 못 읽음', { miss, x });
  return V('NOVA', 0, '걸리는 것 없음', { x });
}
// ── 합의 ── A·B·C 찬성 2명↑ 그리고 합계 0.8↑ (찬성 +0.5 · 보류 0 · 반대 −0.5)
export function team4([A, B, C, D]) {
  const Q = C4.q, T = [A, B, C], buys = T.filter(x => x.vote === 1).length, outs = T.filter(x => x.vote === -1).length, gone = T.filter(x => x.vote == null).length, sum = r2(T.reduce((a, x) => a + (x.vote || 0) * Q.w, 0) - (D.pen ? Q.w : 0) /* 🎴 확인된 악재 기사 */), all = [D, B, C, A], v = all.find(x => x.veto), miss = [A, B, C, D].flatMap(x => x.miss.map(k => `${x.who}.${k}`));
  const bad = D.vote == null || gone > 0; // 🔒 자료가 하나라도 빠지면 안 삼: 빠진 표를 0점으로 치면 있던 반대가 사라짐
  const ok = s => buys >= Q.buys && sum >= s - 1e-9, code = v ? v.veto : bad ? 'MISSING' : buys < Q.buys ? 'QUORUM' : !ok(Q.sum) ? 'TEAM_SUM' : null;
  const why = v ? v.why : code === 'MISSING' ? `자료가 빠짐 (${[A, B, C, D].filter(x => x.vote == null).map(x => x.why).join(' · ')})` : code === 'QUORUM' ? `찬성 ${buys}명 (2명 이상이어야 함)` : code === 'TEAM_SUM' ? `합계 ${sum} (0.8 이상이어야 함)` : '';
  return { ok: !code, code, why, buys, outs, sum, miss, p7: !v && !bad && ok(Q.alt), p8: !v && !bad && ok(Q.sum), cnt: `${buys}:${outs}`, calls: Object.fromEntries([A, B, C, D].map(x => [x.who, x])) };
}

// ── 🎴 v228.290 카드를 실전 표로 (대표님 승인 · ⚙ cardVote 'on' | 'off' 면 예전 표 그대로) ── 막기(veto)와 빠진 자료(null)는 카드가 절대 못 바꿈
//  민재: 5개 시간대 방향 상승 찬성 · 보합 보류 · 하락 반대 (20일 최고가에서 25% 넘게 떨어졌으면 그대로 반대)
//  재윤: 튼튼 + 사고팔기 쉬움 + 파는 힘이 세지 않음 → 찬성 · 약함이거나 사고팔기 어렵거나 예전 기준 반대 → 반대 · 나머지 보류
//  영민: 예전 표 그대로 + 군중 온도 0.8 이상이면 찬성을 보류로 · 기찬: 확인된 악재 기사(소문 아님)면 합계 −0.5 (찬성표는 없음)
export const cardOn = cfg => cfg?.cardVote !== 'off', CV = frz({ hot: 0.8, neg: 0.5 });
export function cardVotes([A, B, C, D], { tv, dv, vv, nv } = {}) {
  const set = (x, v, w) => (v === x.vote ? x : { ...x, vote: v, why: w ? `${x.why} → ${w}` : x.why, old: x.vote }), keep = x => x.veto || x.vote == null;
  const a = keep(A) || !tv?.bias ? A : set(A, num(A.x?.gap) && A.x.gap <= C4.a.far ? -1 : tv.bias === 'BULL' ? 1 : tv.bias === 'BEAR' ? -1 : 0, '');
  const b = keep(B) || !dv?.health ? B : set(B, B.vote === -1 || dv.health === 'WEAK' || dv.liq_ok === false ? -1 : dv.liq_ok === true && num(B.x?.imb) && B.x.imb >= C4.b.ok ? 1 : 0, '');
  const c = keep(C) || C.vote !== 1 || !(vv?.score >= CV.hot) ? C : { ...set(C, 0, '군중이 너무 뜨거움'), cooled: 1 };
  const neg = !D.veto && D.vote != null && nv?.tag === 'NEG' && !nv.rumor && nv.impact >= CV.neg; return [a, b, c, neg ? { ...D, pen: 1, why: '확인된 악재 기사라 합계를 낮춤' } : D];
}
// 💪 강혁 카드 (네 사람 카드만 씀 · 없는 숫자는 안 만듦) → { thesis 30자, trigger 넘으면 상승, invalidation 깨지면 끝, conv 0~1 네 사람 방향이 같은 만큼 }
export function bullCard({ tv, dv, vv, nv } = {}) {
  const S = [tv?.score, dv?.score, num(vv?.score) ? Math.min(vv.score, CV.hot - vv.score) : null, nv?.tag === 'POS' ? nv.impact : nv?.tag === 'NEG' ? -nv.impact : null].filter(num), T = [tv?.bias === 'BULL' && '차트 상승', dv?.health === 'STRONG' && '체력 튼튼', nv?.tag === 'POS' && '호재', vv?.regime && vv.regime !== 'OVERHEAT' && '과열 아님'].filter(Boolean), pos = v => (num(v) && v > 0 ? v : null);
  return { thesis: (T.length ? `${T.slice(0, 3).join('·')}이면 더 오름` : '오를 근거가 약함').slice(0, 30), trigger: pos(tv?.res), invalidation: pos(tv?.sup), conv: S.length >= 2 ? r2(Math.max(0, Math.min(1, avg(S)))) : null };
}
const wonT = v => (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : String(+v.toPrecision(4)));
export const bullSay = c => `${c.thesis}${c.trigger ? ` · ${wonT(c.trigger)}원 넘으면 상승` : ''}${c.invalidation ? ` · ${wonT(c.invalidation)}원 깨지면 끝` : ''}`;
// 🧊 동헌 카드 (네 사람 카드 + 강혁 말) → { counter 30자, downside_risk 0~1 기록만, fee_drag_ok 목표와 1시간 기대폭이 비용을 넘나 | null 모름 } · swing: 72시간이라 1시간 기대폭은 안 봄
export function bearCard({ tv, dv, vv, nv, bull, px = null, imb = null, exp = null, tp = null, cost = null, swing = false } = {}) {
  const near = num(bull?.trigger) && px > 0 ? r2((bull.trigger / px - 1) * 100) : null;
  const w = nv?.tag === 'NEG' ? '악재 기사가 있어 더 빠질 수 있음' : tv?.bias === 'BEAR' ? '차트가 아직 하락 쪽임' : dv?.health === 'WEAK' ? `${dv.reason}이라 팔기 어려울 수 있음` : vv?.regime === 'OVERHEAT' ? '뒤늦게 몰린 자리라 함정일 수 있음' : num(imb) && imb < C4.b.ok ? '파는 쪽이 많아 나쁜 체결일 수 있음' : near != null && near < 0.3 ? `바로 위 ${near}%에 막히는 가격` : bull?.invalidation == null ? '받쳐주는 가격을 못 찾음' : '큰 반박 없음';
  const R = [num(tv?.score) ? (1 - tv.score) / 2 : null, num(dv?.score) ? (1 - dv.score) / 2 : null, vv?.regime ? (vv.regime === 'OVERHEAT' ? 1 : 0.3) : null, nv?.tag === 'NEG' ? nv.impact : null].filter(num);
  return { counter: w.slice(0, 30), downside_risk: R.length >= 2 ? r2(avg(R)) : null, fee_drag_ok: !num(tp) || !num(cost) ? null : tp > cost && (swing || !num(exp) || exp > cost) };
}
// ── 봉 받기 (기억: 코인 10분) ── 만들어지는 봉은 뺌 · 못 받으면 null (회의는 결측으로 봄)
//  🔧 v228.286 api.candles 는 오래된 봉 먼저 (bithumb.js asBars 가 이미 뒤집음) · 예전엔 최신 먼저로 읽어 기울기가 거꾸로였음
const M = { h: new Map(), b: null }; export const c4Reset = () => { M.h.clear(); M.b = null; };
const up = (raw, n) => arr(raw).slice(-(n + 1), -1);
export async function histOf(api, m, now = Date.now()) {
  const o = M.h.get(m); if (o && now >= o.at && now - o.at < C4.histMs) return o.v; if (typeof api?.candles !== 'function') return null;
  const [a, b] = await Promise.all([api.candles(m, 240, 12).catch(() => null), api.candles(m, 'day', 22).catch(() => null)]); if (!Array.isArray(a) || !Array.isArray(b)) return null;
  const v = { c4: up(a, 10).map(k => +k.trade_price), d1: up(b, 20).map(k => [+k.high_price, +k.trade_price]) }; M.h.delete(m); M.h.set(m, { at: now, v }); while (M.h.size > 80) M.h.delete(M.h.keys().next().value); return v;
}
// 🪙 v228.288 비트코인이 50일 평균 위인가 → true | false | null 모름 (닫힌 하루봉 50개 · 30분 기억 · 봉은 오래된 것 먼저)
export async function btcUp50(api, now = Date.now()) {
  if (typeof api?.candles !== 'function') return null;
  if (!(M.b && now >= M.b.at && now - M.b.at < C4.btcMs)) { const d = await api.candles('KRW-BTC', 'day', C4.btcDays + 2).catch(() => null), c = up(d, C4.btcDays).map(k => +k.trade_price), px = +arr(d).at(-1)?.trade_price; M.b = c.length === C4.btcDays && c.every(v => v > 0) && px > 0 ? { at: now, up: px > avg(c) } : null; }
  return M.b ? M.b.up : null;
}
// 이 코인의 지난 매매 → { stopCool: 손절 뒤 30분, again: 회의로 산 지 30분 } (같은 코인만)
export function coinRest(trades, m, now = Date.now(), pos = []) {
  const T = arr(trades).filter(t => t?.market === m && !t.gone), at = v => (num(v) ? v : Date.parse(v) || 0);
  return { stopCool: T.some(t => +t.pct < 0 && /stop/i.test(`${t.why || ''} ${t.restWhy || ''}`) && now - at(t.at) >= 0 && now - at(t.at) < C4.stopMs), again: [...T.filter(t => t.ai?.mo).map(t => at(t.opened)), ...arr(pos).filter(p => p?.market === m && p.ai?.mo).map(p => at(p.openedAt))].some(t => t > 0 && now - t >= 0 && now - t < C4.againMs) };
}
