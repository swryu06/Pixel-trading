// 📒 v228.281 회의 기록 장부 (기록만 · 매매에는 안 씀 · AI 0번)
//  ① 막힌 이유 세기 (하루마다)  ② 후보마다 15분·1시간·4시간·72시간 뒤 가상 손익 (비용 뺌)
//  ③ 직원별로 '찬성하면 오히려 나빴는지'(역방향)  ④ 쉬는 시간에 막힌 후보  ⑤ 무작위 후보와 비교  ⑥ 바이낸스 상장·비상장, 김프·호가 결측 나누기
import { load, save, roWatch } from './store.js';
const num = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, av = v => (v.length ? r2(v.reduce((a, x) => a + x, 0) / v.length) : null), MIN = 60e3, H = 3600e3;
export const S4 = Object.freeze({ key: 'crew4Log', keep: 1500, days: 60, sameMs: 30 * MIN, rndMs: H, revN: 30, win: Object.freeze([['15분', 15 * MIN, 10 * MIN], ['1시간', H, 30 * MIN], ['4시간', 4 * H, H], ['72시간', 72 * H, 6 * H]]) });
// 세는 칸 → 우리말
export const CNT = Object.freeze({ stale: '시세가 낡음', cooldown_signal: '같은 신호 쉬는 시간', cooldown_reentry: '같은 코인 30분 재진입', cooldown_stop: '손절 뒤 30분', spread: '호가 차이', quorum_votes: '찬성 2명 미달', quorum_sum: '합계 0.8 미달', missing: '자료 빠짐', shake: '흔들림', chase: '이미 많이 오름', warning: '유의 종목', crash: '급락', news: '큰 악재', held: '이미 보유', max_open: '보유 수 한도', streak: '연패 감속', rr: '손익비', wall: '매도벽', depth: '매수 잔량', slippage: '그새 값이 오름', quiet: '쉬는 시간대', signal: '신호 확인이 모자람', cluster: '같이 움직이는 코인', swing: '스윙은 기록만', other: '그 밖' });
const CODE = { STALE_SNAPSHOT: 'stale', STALE_MARKET: 'stale', COOLDOWN: 'cooldown_signal', REENTRY: 'cooldown_reentry', STOP_COOL: 'cooldown_stop', SPREAD_WIDE: 'spread', QUORUM: 'quorum_votes', TEAM_SUM: 'quorum_sum', MISSING: 'missing', SCHEMA_FAIL: 'missing', SHAKE_HIGH: 'shake', CHASE: 'chase', WARNING: 'warning', CRASH: 'crash', BAD_NEWS: 'news', HELD: 'held', MAX_OPEN: 'max_open', STREAK_THROTTLE: 'streak', STOP_RR: 'rr', WALL_NEAR: 'wall', DEPTH_LOW: 'depth', SLIPPAGE: 'slippage', QUIET_HOUR: 'quiet', MTF_LOW: 'signal', TRIGGER_UNCONFIRMED: 'signal', SELL_PRESSURE: 'signal', CLUSTER: 'cluster', SWING_SHADOW: 'swing', FUTURE_DATA: 'missing' };
// 거절 코드 또는 엔진이 막은 글 → 세는 칸
export function cntKey(code, why = '') {
  if (CODE[code]) return CODE[code]; const w = String(why || code || '');
  return /동시 보유/.test(w) ? 'max_open' : /이미 (보유|가진)/.test(w) ? 'held' : /유의|거래지원/.test(w) ? 'warning' : /급락/.test(w) ? 'crash' : /손절.*(쉼|쉽|쉬)|쿨다운/.test(w) ? 'cooldown_stop' : 'other';
}
export const COOL = Object.freeze(['COOLDOWN', 'REENTRY', 'STOP_COOL', 'QUIET_HOUR']);
// 줄: { t, m, p 값, k 'j' 심사|'s' 감속으로 안 연 회의|'r' 무작위, c 막힌 코드, b 1 삼, v [A,B,C,D] 표, o [예전 4명], ob 1 예전 규칙이면 삼, n 바이낸스 1|0|null, g 김프 %|null, x 빠진 자료, s 합계, p7·p8, z 예상 미끄러짐 bps, cm 1 커뮤니티 과열로 영민 찬성을 보류로, c5 커뮤니티 숫자 [공포·탐욕, 인기 검색, 글 배수, 약세 %, 투표 %] 기록만, rr 1 비용 통일로 판단이 바뀜, q 1 쉬는 시간만 아니면 통과, y [15분, 1시간, 4시간, 72시간] 숫자 | null 기다림 | 'x' 못 잼 }
export const s4Book = () => { let v; try { v = load(S4.key, null); } catch { v = null; } return { since: +v?.since || 0, rows: arr(v?.rows), day: v?.day && typeof v.day === 'object' ? v.day : {}, sk: +v?.sk || 0 }; };
export const s4Put = (b, now = Date.now()) => { const D = Object.keys(b.day).sort().slice(-S4.days); return save(S4.key, { since: b.since || now, rows: b.rows.slice(-S4.keep), day: Object.fromEntries(D.map(d => [d, b.day[d]])), sk: b.sk }); };
export const kDay = t => new Date(t + 9 * H).toISOString().slice(0, 10);
// 한 번에 여러 줄 + 세기
export function s4Add({ rows = [], cnt = [] } = {}, now = Date.now()) {
  if (roWatch() || (!rows.length && !cnt.length)) return 0; const b = s4Book(); let n = 0;
  for (const r of rows) { if (!(r.p > 0)) continue; const d = b.rows.findLast(x => x.m === r.m && x.k === r.k); if (!r.b && d && now - d.t < S4.sameMs && d.c === r.c) continue; b.rows.push({ t: now, ...r, y: [null, null, null, null] }); n++; }
  const D = (b.day[kDay(now)] ||= {}); for (const k of cnt) D[k] = (D[k] || 0) + 1; s4Put(b, now); return n;
}
// 주문 길에서 막힘: 방금 '삼'으로 적은 줄을 막힘으로 고치고 셈
export function s4Fail(m, code, why = '', now = Date.now()) { if (roWatch()) return ''; const b = s4Book(), r = b.rows.findLast(x => x.k === 'j' && x.m === m && x.b && now - x.t < 10 * MIN), key = cntKey(code, why); if (r) { delete r.b; r.c = code || key; } const D = (b.day[kDay(now)] ||= {}); D[key] = (D[key] || 0) + 1; s4Put(b, now); return key; }
// 무작위 비교: 한 시간에 하나 · 회의 후보 중에서 (신호와 상관없이)
export function rndPick(picks, now = Date.now(), rows = s4Book().rows) { const L = arr(picks).filter(p => +p?.ticker?.price > 0); if (!L.length || rows.some(r => r.k === 'r' && now - r.t < S4.rndMs && now >= r.t)) return null; const h = Math.floor(now / S4.rndMs), x = Math.imul(h ^ (h >>> 7), 2654435761) >>> 0; return L[x % L.length]; }
export function s4Tick(rows, px, cost, now = Date.now()) {
  let ch = false; for (const r of rows) { if (!arr(r.y).some(v => v === null)) continue; r.y = r.y.map((v, i) => { if (v !== null) return v; const [, at, late] = S4.win[i], a = now - r.t; if (a < at) return v; const p = a <= at + late ? +px?.[r.m] : 0; if (p > 0) { ch = true; return r2((p / r.p - 1) * 100 - cost); } if (a > at + late) { ch = true; return 'x'; } return v; }); } return ch;
}
const Y = (L, i) => L.map(r => r.y?.[i]).filter(num), st = L => S4.win.map((_, i) => { const v = Y(L, i); return { n: v.length, y: av(v) }; });
// 역방향: 찬성했을 때 평균 − 찬성 안 했을 때 평균 (마이너스면 거꾸로 맞힘) · w 'v' 새 4인 | 'o' 예전 4명
export function revStat(rows, w = 'v') { const J = arr(rows).filter(r => r.k === 'j' && Array.isArray(r[w])); return [0, 1, 2, 3].map(i => ({ i, win: S4.win.map((_, q) => { const Q = J.filter(r => num(r[w][i]) && num(r.y?.[q])), a = Q.filter(r => r[w][i] > 0).map(r => r.y[q]), b = Q.filter(r => !(r[w][i] > 0)).map(r => r.y[q]), d = a.length && b.length ? r2(av(a) - av(b)) : null; return { a: a.length, b: b.length, d, rev: d != null && d < 0 && a.length >= S4.revN && b.length >= S4.revN }; }) })); }
export function s4Stat(b = s4Book(), now = Date.now()) {
  const J = b.rows.filter(r => r.k === 'j'), B = J.filter(r => r.b), R = b.rows.filter(r => r.k === 'r'), Q = b.rows.filter(r => COOL.includes(r.c)), tot = {}; for (const d of Object.values(b.day)) for (const [k, n] of Object.entries(d)) tot[k] = (tot[k] || 0) + n;
  const bs = st(B), rs = st(R), part = f => { const L = J.filter(f); return { n: L.length, y: av(Y(L, 1)) }; };
  return { n: J.length, buy: B.length, old: J.filter(r => r.ob).length, rr: J.filter(r => r.rr).length, cm: J.filter(r => r.cm).length, cmY: av(Y(J.filter(r => r.cm), 1)), p7: J.filter(r => r.p7).length, p8: J.filter(r => r.p8).length, slip: av(J.map(r => r.z).filter(num)), bs, rs, ex: bs.map((x, i) => (x.y == null || rs[i].y == null ? null : r2(x.y - rs[i].y))), quiet: { n: Q.length, ok: Q.filter(r => r.q).length, w: st(Q) },
    bn: { on: part(r => r.n === 1), off: part(r => r.n === 0), unk: part(r => r.n == null) }, miss: { kimp: J.filter(r => r.g == null).length, kimpOn: J.filter(r => r.g == null && r.n === 1).length, book: J.filter(r => arr(r.x).some(k => /^DIANA\./.test(k))).length, hist: J.filter(r => arr(r.x).some(k => /^TARO\./.test(k))).length, other: J.filter(r => arr(r.x).some(k => /^(VIBE|NOVA)\./.test(k))).length }, today: b.day[kDay(now)] || {}, tot, rev: revStat(b.rows), revOld: revStat(b.rows, 'o') };
}
// ── 화면 (🧪 실험실 회의 칸 안) ──
const p = v => (v == null ? '–' : `${v > 0 ? '+' : ''}${r2(v)}%`), W = S4.win.map(w => w[0]), th = a => `<tr>${a.map(x => `<th>${x}</th>`).join('')}</tr>`, tr = a => `<tr>${a.map(x => `<td>${x}</td>`).join('')}</tr>`;
export function s4Html(b = s4Book(), now = Date.now()) {
  const s = s4Stat(b, now), nm = ['민재', '재윤', '영민', '기찬'], rt = (R, N) => `<table class="zt">${th(['', ...W])}${R.map(r => tr([N[r.i], ...r.win.map(x => `${p(x.d)}${x.rev ? ' ⚠' : ''}`)])).join('')}</table>`;
  const K = Object.keys(CNT).filter(k => s.tot[k]), less = s.old ? (s.buy < s.old ? `줄었어요 (예전 규칙 ${s.old}건 → ${s.buy}건)` : `안 줄었어요 (예전 규칙 ${s.old}건 → ${s.buy}건)`) : `견줄 기록을 모으는 중 (지금 ${s.buy}건)`;
  return `<b>📒 4인 회의 성적</b><table class="zt">${tr(['매수 건수', less])}${tr(['비용 통일로 바뀐 판단', `${s.rr}건`])}${tr(['무작위보다 (1시간)', `${p(s.ex[1])} <small>매수 ${s.bs[1].n} · 무작위 ${s.rs[1].n}</small>`])}</table>`
    + `<details data-k="c41"><summary>막힌 이유 세기</summary>${K.length ? `<table class="zt">${th(['이유', '오늘', '모두'])}${K.sort((a, c) => s.tot[c] - s.tot[a]).map(k => tr([`${CNT[k]} <small>${k}</small>`, s.today[k] || 0, s.tot[k]])).join('')}</table>` : '<p class="empty">아직 없어요.</p>'}</details>`
    + `<details data-k="c42"><summary>가상 손익 (비용 뺌)</summary><table class="zt">${th(['', ...W])}${tr(['사기로 한 것', ...s.bs.map(x => p(x.y))])}${tr(['무작위', ...s.rs.map(x => p(x.y))])}${tr([`쉬는 시간에 막힘 ${s.quiet.n}`, ...s.quiet.w.map(x => p(x.y))])}</table><p class="note">합계 기준 0.7이면 ${s.p7}건, 0.8이면 ${s.p8}건이 통과해요. 예상 미끄러짐은 평균 ${s.slip ?? '–'}bps예요. 커뮤니티 과열로 영민이 보류한 것은 ${s.cm}건(1시간 뒤 ${p(s.cmY)})이에요.</p></details>`
    + `<details data-k="c43"><summary>거꾸로 맞히는 직원</summary>${rt(s.rev, nm.map((n, i) => (i === 3 ? `${n} (막기만)` : n)).slice(0, 4))}<p class="note">찬성했을 때와 안 했을 때의 차이예요. ⚠는 ${S4.revN}건씩 쌓였는데도 마이너스인 칸이에요. 판정에는 안 써요.</p><b>예전 4명 방식</b>${rt(s.revOld, ['민재', '재윤', '기찬', '영민'])}</details>`
    + `<details data-k="c44"><summary>바이낸스 상장 · 빠진 자료</summary><table class="zt">${th(['', '건수', '1시간'])}${[['상장', s.bn.on], ['비상장', s.bn.off], ['모름', s.bn.unk]].map(([k, x]) => tr([k, x.n, p(x.y)])).join('')}</table><table class="zt">${th(['빠진 자료', '건수'])}${[['김프 (상장 코인)', s.miss.kimpOn], ['김프 (비상장이라 없음·모름)', s.miss.kimp - s.miss.kimpOn], ['호가·체결', s.miss.book], ['4시간·하루 봉', s.miss.hist], ['그 밖', s.miss.other]].map(x => tr(x)).join('')}</table></details>`;
}
