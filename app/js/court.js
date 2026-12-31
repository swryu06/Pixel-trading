// ⚖ v228.235 청문회 판결 규칙 (순수 · 읽기만 · 주문·설정과 안 이어짐 · AI 0원)
//  새 코드 직원 3명: 검사 이준(손해가 난 묶음을 기소) · 변호사 다온(바꾸면 생기는 부작용을 숫자로) · 판사 해솔(실험칸 · 무덤칸 · 결재 올림)
//  사건 ① 자동: 신호·팀마다 판 거래가 쌓일 때 1만원당 손해면 열림 ② 규칙: 이미 바꾼 것·연습 중인 것·버린 것 (RULES · 이유와 시각만 적음)
//  성적은 전부 이 기기의 기록에서 바로 셈 (코드에 거래 숫자를 적어 두지 않음) · 판결은 의견일 뿐 아무것도 자동으로 안 바꿈
import { TECH_BY, tkIdOf } from './techlanes.js';
import { zlOf, zlMode, betTrades, qkSum, qkSize, QK } from './zlabrec.js';
import { quPairs, trPairs } from './yjquit.js';
import { wtPairs } from './yjspeed.js';
import { GRAVE } from './zlab.js';

export const CREW = Object.freeze({ pro: ['검사', '이준'], def: ['변호사', '다온'], jud: ['판사', '해솔'] });
export const CT = Object.freeze({ key: 'pt-court', steps: [10, 20, 30, 50], every: 50, min: 20, big: 30, win: 100, small: 6000, keep: 200 });
export const VERD = Object.freeze({ lab: '실험칸', grave: '무덤칸', ok: '결재 올림' });
const num = v => v != null && Number.isFinite(+v), arr = v => (Array.isArray(v) ? v : []), ms = t => +new Date(t);
const w1 = v => `${v > 0.05 ? '+' : v < -0.05 ? '−' : ''}${Math.abs(v).toFixed(1)}원`, w0 = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString()}원`;
const stake = t => (num(t.pct) && Math.abs(t.pct) >= 0.02 && t.pnl ? Math.abs(t.pnl / t.pct * 100) : null);
const openAt = t => ms(t.opened || t.at), hourK = t => new Date(openAt(t) + 9 * 3600e3).getUTCHours();

// 피고와 묶음 (직접 판 것·직접 산 것·사라진 것은 직원 탓이 아니라 뺌)
export function caseOf(t) {
  if (!t || t.gone || t.why === 'gone' || t.via === 'manual' || t.mode === 'hand' || !num(t.pct) || !num(t.pnl) || !(ms(t.at) > 0)) return null;
  const id = tkIdOf(t.via);
  if (id) return { key: `tk:${id}`, who: 'DESK', ko: `유진 · ${TECH_BY[id].ko}` };
  if (t.via === 'desk' || t.via === 'sqzh') return { key: t.via, who: 'DESK', ko: t.via === 'desk' ? '유진 · 전담 매매' : '유진 · 수축 매매' };
  if (t.via === 'hunt') return { key: 'hunt', who: 'TAPE', ko: '하준 · 급등 사냥' };
  return { key: 'meet', who: 'ACE', ko: '회의팀 · 회의 매수' };
}
// 성적 한 줄: 횟수·승률·손익비·1만원당 (지금 앱의 다른 화면과 같은 셈) + 한 번 평균 원 · 하루 매매수
export function stOf(ts) {
  const x = arr(ts), s = zlOf(x.map(t => +t.pct)); if (!x.length) return s;
  const at = x.map(t => ms(t.at)), days = Math.max(1, (Math.max(...at) - Math.min(...at)) / 864e5), pnl = x.reduce((a, t) => a + +t.pnl, 0);
  return { ...s, l: s.n - s.w, pnl, one: pnl / s.n, day: s.n / days, good: x.filter(t => t.pnl > 0).reduce((a, t) => a + +t.pnl, 0) };
}
export const isTrial = n => CT.steps.includes(n) || (n > 50 && n % CT.every === 0);

// ── 판사 해솔 (순수): 적으면 실험칸 · 뒤쪽 절반이 벌었으면 기소안 기각(무덤칸) · 30번↑ 앞뒤 다 손해면 대표님 결재 · 나머지 실험칸
export function judge(n, h1, h2) {
  if (n < CT.min) return ['lab', `${n}번뿐이라 더 모으고 다시 봐요`];
  if (h2 >= 0) return ['grave', '최근 절반은 안 잃어서 바꿀 이유가 없어요'];
  if (n >= CT.big && h1 < 0) return ['ok', '앞뒤 절반이 모두 손해라 대표님께 올려요'];
  return ['lab', n < CT.big ? `손해지만 ${CT.big}번까지 더 봐요` : '최근에만 손해라 더 지켜봐요'];
}
// 한 사건 (순수): ts = 그때까지 끝난 거래 (오래된 것부터)
export function trial(c, ts, n, { fee = 8 } = {}) {
  const x = ts.slice(-CT.win), s = stOf(x); if (!(s.per < 0)) return null;
  const h = Math.floor(x.length / 2), h1 = zlOf(x.slice(0, h).map(t => +t.pct)).per, h2 = zlOf(x.slice(h).map(t => +t.pct)).per, [k, why] = judge(n, h1, h2);
  const st = x.map(stake).filter(num), avg = st.length ? st.reduce((a, b) => a + b, 0) / st.length : null, cut = avg > CT.small * 1.1;
  const save = cut ? x.reduce((a, t) => a + t.pnl * (Math.min(1, CT.small / (stake(t) || avg)) - 1), 0) : 0, t = x.at(-1);
  const fix = cut ? `${CT.small.toLocaleString()}원으로 줄이기` : '연습으로 돌리기';
  return { id: `${c.key}:${t.pid || t.no || t.at}`, g: c.key, n, at: ms(t.at), who: c.who, ko: c.ko, k, fix, why, b: s, cut, save,
    pro: `${s.n}번 중 ${s.l}번 졌고 1만원당 ${w1(s.per)}이에요. ${fix}를 청구해요.`,
    def: cut ? `이긴 ${s.w}번이 번 ${w0(s.good)}도 같이 줄어요. 수수료 ${fee}원을 빼기 전엔 1만원당 ${w1(s.per + fee)}이에요.` : `하루 매매가 ${s.day.toFixed(1)}번 줄고, 이긴 ${s.w}번이 번 ${w0(s.good)}도 없어져요.`,
    jud: `${VERD[k]}. ${why}.` };
}
// 거래 일지 → 자동 사건들 · old: 저장해 둔 판결 (일지가 1,000건에서 잘려도 횟수가 이어지게 마지막 판결 거래로 맞춤)
export function trials(J, { mode = 'live', old = [], fee = 8 } = {}) {
  const G = new Map(), out = new Map(arr(old).filter(v => v?.id && v.g).map(v => [v.id, v]));
  for (const t of arr(J).filter(t => t?.mode === mode).sort((a, b) => ms(a.at) - ms(b.at))) { const c = caseOf(t); if (!c) continue; if (!G.has(c.key)) G.set(c.key, { c, ts: [] }); G.get(c.key).ts.push(t); }
  for (const { c, ts } of G.values()) {
    const idOf = t => `${c.key}:${t.pid || t.no || t.at}`; let off = 0, from = 0;
    for (let i = ts.length - 1; i >= 0; i--) { const v = out.get(idOf(ts[i])); if (v) { off = v.n - (i + 1); from = off ? i + 1 : 0; break; } }
    for (let i = from; i < ts.length; i++) if (isTrial(i + 1 + off)) { const v = trial(c, ts.slice(0, i + 1), i + 1 + off, { fee }); if (v) out.set(v.id, v); }
  }
  return [...out.values()].sort((a, b) => b.at - a.at).slice(0, CT.keep);
}
// 판결 뒤 성적: 같은 묶음에서 판결 시각 뒤에 산 거래
export const afterOf = (v, J, mode = 'live') => arr(J).filter(t => t?.mode === mode && caseOf(t)?.key === v.g && openAt(t) >= v.at);

// ── 규칙 사건 (이유와 배포 시각만) ──
const yj = t => caseOf(t)?.who === 'DESK', R = (id, at, who, k, ko, what, x) => Object.freeze({ id, at: ms(at), who, k, ko, what, ...x });
const V31 = '2026-12-31T09:54:25Z', V30 = '2026-12-31T09:46:55Z', V32 = '2026-12-31T10:17:37Z', V34 = '2026-12-31T10:32:33Z';
const pair = f => ctx => { const A = f(ctx); return { b: zlOf(A.map(p => p.d)), a: zlOf(A.map(p => p.x)), same: 1 }; };
const bet = m => ctx => { const T = betTrades(ctx.notes); if (!T.length) return null; const a = zlMode(T.map(t => ({ ...t, up: 0, vr: 1 })), m); return { b: zlOf(T.map(t => t.d)), a: { n: a.n, win: a.win, per: a.per, rr: null }, same: 1 }; };
export const RULES = Object.freeze([
  R('huntbtc', V34, 'TAPE', 'ok', '비트코인 약할 때 6,000원', '비트코인이 20시간 평균 아래고 1시간에 0.2% 넘게 빠지면 하준은 6,000원만 사요. 매수는 안 막아요.', { pro: '비트코인이 약할 때 산 돌파는 손해가 더 컸어요.', def: '막으면 매매수가 줄어요. 금액만 줄여야 해요.', sel: t => t.via === 'hunt' }),
  R('meet6', V32, 'ACE', 'ok', 'AI 반대·확신 낮음 6,000원', 'AI가 반대하거나 확신이 낮은 회의 매수는 6,000원만 사요. 매수는 안 막아요.', { pro: '반대가 있는 매수를 큰 금액으로 샀어요.', def: '막으면 회의 매수가 더 줄어요. 금액만 줄여야 해요.', sel: t => caseOf(t)?.key === 'meet' }),
  R('night6', V31, 'DESK', 'ok', '새벽 0~3시 6,000원', '밤 12시부터 새벽 3시 사이에 유진이 새로 사는 건 6,000원이에요. 매수는 안 막아요.', { pro: '새벽 0~3시에 산 거래가 유독 나빴어요.', def: '막으면 매매수가 줄어요. 금액만 줄여야 해요.', sel: t => yj(t) && hourK(t) < 3 }),
  R('hour58', V34, 'TAPE', 'lab', '1시간봉 마감 2분 전 돌파', '가상으로만 기록해요. 진짜 주문은 안 해요.', { pro: '지금 진입 말고 봉 마감 직전 돌파를 봐야 해요.', def: '빗썸 기록이 아직 없어요. 바로 실전은 안 돼요.', calc: c => ({ b: zlOf(c.J.filter(t => t.via === 'hunt').map(t => +t.pct)), a: zlOf(arr(c.hb?.rows).map(r => r[2])) }) }),
  R('hudip', V34, 'TAPE', 'lab', '첫 눌림 반등', '가상으로만 기록해요. 진짜 주문은 안 해요.', { pro: '돌파를 쫓지 말고 첫 눌림에서 사야 해요.', def: '기록이 너무 적어서 운일 수 있어요.', calc: c => ({ b: zlOf(c.J.filter(t => t.via === 'hunt').map(t => +t.pct)), a: zlOf(arr(c.hu?.drows).filter(r => num(r?.net)).map(r => +r.net)) }) }),
  R('kelly', V34, 'DESK', 'lab', '쿼터 켈리 배팅', '같은 거래를 금액만 바꿔 다시 세요. 실전 금액은 등급 방식 그대로예요.', { pro: '최근 성적에 맞춰 금액을 정해야 해요.', def: '성적이 마이너스면 늘 최소 금액이 돼요.', calc: c => { const T = betTrades(c.notes); if (!T.length) return null; const a = qkSum(T, (x, h) => qkSize(h, c.seed)), b = qkSum(T, x => x.krw), s = zlOf(T.map(t => t.d)); return { b: { ...s, per: b.per }, a: { ...s, per: a.per }, same: 1 }; } }),
  R('walltp', V32, 'DESK', 'lab', '매도벽 1틱 앞 익절', '같은 거래를 가상으로 견줘요. 실제 매도는 그대로예요.', { pro: '매도벽 바로 앞에서 못 팔고 되밀렸어요.', def: '벽이 뚫리면 더 벌 거래를 일찍 팔아요.', calc: pair(c => wtPairs(c.notes, c.sp)) }),
  R('trail', V31, 'DESK', 'lab', '추적 스탑 −0.3%', '같은 거래를 가상으로 견줘요. 실제 매도는 그대로예요.', { pro: '올랐다가 되밀린 이익을 지켜야 해요.', def: '크게 갈 거래도 흔들림에 팔려요.', calc: pair(c => trPairs(c.notes, c.qu)) }),
  R('quit20', V30, 'DESK', 'lab', '20분 조기 정리', '같은 거래를 가상으로 견줘요. 실제 매도는 그대로예요.', { pro: '20분 안에 못 오른 거래가 손절까지 갔어요.', def: '늦게 오르는 거래까지 잘려요.', calc: pair(c => quPairs(c.notes, c.qu)) }),
  ...[['osc', V34, 'DESK'], ['am', V34, 'DESK'], ['ot', V34, 'DESK'], ['hu55', V34, 'TAPE'], ['huAmb', V34, 'TAPE'], ['huRet', V34, 'TAPE'], ['huSq', V34, 'TAPE'], ['huStr', V34, 'TAPE'], ['cor8', V32, 'DESK'], ['low3', V32, 'DESK'], ['be35', V30, 'DESK'], ['cd2', V30, 'DESK']].map(([id, at, who]) => {
    const g = GRAVE.find(x => x.id === id), ko = g.ko.replace(/^\S+\s(하준 )?/, ''); return R('g-' + id, at, who, 'grave', ko, g.why, { pro: `성적을 올리려면 '${ko}' 규칙이 필요해요.`, def: `반대해요. ${g.why}.`, ...(g.t === 'mode' ? { calc: bet(id) } : {}) });
  }),
]);
// 규칙 사건의 전·후 (순수): sel = 진짜 거래를 배포 시각으로 나눔 · calc = 가상 기록과 견줌
export function ruleStat(r, ctx) {
  if (r.sel) { const T = ctx.J.filter(r.sel); return { b: stOf(T.filter(t => openAt(t) < r.at)), a: stOf(T.filter(t => openAt(t) >= r.at)), real: 1 }; }
  try { return r.calc?.(ctx) || null; } catch { return null; }
}
export const ruleCase = r => ({ id: 'r:' + r.id, rule: r.id, at: r.at, who: r.who, ko: `${r.who === 'DESK' ? '유진' : r.who === 'TAPE' ? '하준' : '회의팀'} · ${r.ko}`, k: r.k, pro: r.pro, def: r.def, jud: `${VERD[r.k]}. ${r.k === 'ok' ? '대표님이 승인해서 실전에 넣었어요.' : r.k === 'lab' ? '가상 기록부터 모아요.' : '다시 꺼내지 않아요.'}`, what: r.what });

// 화면에 줄 사건 목록 (최신순) · J 는 피고가 있는 지금 모드 거래만
export function courtCases(ctx) {
  const T = trials(ctx.J, ctx), J = arr(ctx.J).filter(t => t?.mode === ctx.mode && caseOf(t)), c = { ...ctx, J };
  const A = T.map(v => ({ ...v, what: v.k === 'lab' ? '규칙은 그대로 두고 가상으로만 견줘요.' : v.k === 'ok' ? '아직 바꾼 것 없음. 대표님 결재를 기다려요.' : `${v.why}. 이번 청구는 버려요.`, stat: { b: v.b, a: stOf(afterOf(v, J, ctx.mode)), same: 0 } }));
  return { saved: T, list: [...A, ...RULES.map(r => ({ ...ruleCase(r), stat: ruleStat(r, c) }))].sort((a, b) => b.at - a.at) };
}
