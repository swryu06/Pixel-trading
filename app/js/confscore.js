// 🎯 v228.271 새 확신 점수 confidence_score (기록만 · Shadow · AI 0원) ⚙ confScore 'shadow'(기본) | 'off'
//  재료 4가지 (이미 있는 숫자만 · 새 요청 없음): 📊 차트 방향 40 · 🤝 팀 점수 25 · 🌊 흔들림 25 · ↔ 호가 차이 10 → 0~100 (순수)
//  없는 재료는 빼고 나눔 · 차트 방향이 없거나 재료가 2개 미만이면 점수 없음
//  회의 후보: 점수판 기록(preds TEAM)에 재료와 1시간 뒤 결과가 이미 있어 그대로 채점 · 산 거래: 산 때 점수만 따로 적어 거래 일지와 짝 (confScoreLog)
//  ⛔ 매수 결정·주문 금액·손절·한도는 이 점수를 안 봄 (읽는 곳은 🧪 실험실 카드뿐)
import { load, save, roWatch } from './store.js';
import { preds, trades, noiseFactor } from './journal.js';
import { roundTripPct } from './risk.js';
import { normCandles } from './ta.js';
import { cfOf } from './chartfeat.js';
import { simScalpRef } from './sim.js';
import { shakeOf } from './simup.js';
import { history5 } from './market.js';
export const CSK = Object.freeze({ key: 'confScoreLog', keep: 1500, everyMs: 10e3, nearMs: 15 * 60e3, lateMs: 5 * 60e3, tries: 3, need: 50 });
export const CS = Object.freeze({ w: Object.freeze({ dir: 40, team: 25, shake: 25, spr: 10 }), bands: Object.freeze([0, 30, 50, 60, 70, 101]) });
const fin = v => typeof v === 'number' && Number.isFinite(v), c01 = v => Math.max(0, Math.min(1, v));
export function csScore({ mtf = null, total = null, pn = null, spr = null } = {}) {
  if (!fin(mtf)) return null;
  const P = [[CS.w.dir, c01((mtf + 3) / 6)]];
  if (fin(total)) P.push([CS.w.team, c01((total + 1) / 5)]);
  if (fin(pn)) P.push([CS.w.shake, 1 - c01((pn - 5) / 35)]);
  if (fin(spr)) P.push([CS.w.spr, 1 - c01(spr / 0.4)]);
  if (P.length < 2) return null;
  return Math.round(P.reduce((a, [w, s]) => a + w * s, 0) / P.reduce((a, [w]) => a + w, 0) * 100);
}
export const csBand = s => { for (let i = 0; i < CS.bands.length - 1; i++) if (s < CS.bands[i + 1]) return i; return CS.bands.length - 2; };

export const csOn = cfg => cfg?.confScore !== 'off' && cfg?.swingC === 'off'; // v228.288 스윙 실전 구조에서는 그림자 기록을 끔
export const csPred = p => csScore({ mtf: p?.mtf, total: p?.total, pn: p?.pn, spr: p?.rk?.spread });
export const csBook = () => { let v; try { v = load(CSK.key, null); } catch { v = null; } return { since: +v?.since || 0, rows: Array.isArray(v?.rows) ? v.rows : [] }; };
// 산 때 점수: 15분 안 점수판 재료가 있으면 그것 · 없으면 그때까지 닫힌 봉으로 차트 방향·흔들림만
export async function csAt(eng, m, t) {
  let q = null; try { const L = preds(); for (let i = L.length - 1; i >= 0; i--) { const p = L[i], a = Date.parse(p?.at); if (a < t - CSK.nearMs) break; if (p.src === 'TEAM' && p.market === m && a <= t + 60e3) { q = p; break; } } } catch { q = null; }
  const s0 = q ? csPred(q) : null; if (s0 != null) return { s: s0, k: 'b' };
  const c5 = normCandles(await eng.api.candles(m, 5, 200)), c15 = normCandles(await eng.api.candles(m, 15, 200)), c60 = normCandles(await eng.api.candles(m, 60, 200)), end = b => Date.parse(`${b.t}+09:00`);
  const five = (await history5(eng.api, m, c5)).filter(b => end(b) + 300e3 <= t), px = five.at(-1)?.close; if (!(px > 0)) return { s: null, k: 'c' };
  return { s: csScore({ mtf: cfOf(c15, c60, t)?.mtf ?? null, total: q?.total ?? null, pn: shakeOf(simScalpRef(five, roundTripPct(eng.cfg), px, noiseFactor().x)), spr: q?.rk?.spread ?? null }), k: 'c' };
}
let BUSY = false; const TRY = new Map();
export async function csTick(eng, now = Date.now()) {
  if (BUSY || roWatch() || eng?.roOn || !csOn(eng?.cfg)) return; const done = new Set(csBook().rows.map(r => r.id)), p = (eng.st?.positions || []).find(x => x?.id && x.openedAt > 0 && now - x.openedAt < CSK.lateMs && !done.has(x.id) && (TRY.get(x.id) || 0) < CSK.tries);
  if (!p) return; BUSY = true; TRY.set(p.id, (TRY.get(p.id) || 0) + 1); if (TRY.size > 200) TRY.delete(TRY.keys().next().value);
  try {
    const x = await csAt(eng, p.market, p.openedAt); if (x.s == null) return; const b = csBook(); if (b.rows.some(r => r.id === p.id)) return;
    save(CSK.key, { since: b.since || now, rows: [...b.rows, { id: p.id, at: p.openedAt, m: p.market, v: p.via || 'meet', s: x.s, k: x.k }].slice(-CSK.keep) });
  } catch { /* 기록만 · 다음에 다시 (3번까지) */ } finally { BUSY = false; }
}
export function csInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__csIn || typeof P.tick !== 'function') return; P.__csIn = 1; const tk = P.tick; let at = 0;
  P.tick = Object.assign(function (...a) { try { const n = Date.now(); if (n - at >= CSK.everyMs || n < at) { at = n; csTick(this, n).catch(() => {}); } } catch { /* 기록만 */ } return tk.apply(this, a); }, tk);
}
// ── 채점 (순수) ── 줄 { t, s, y } y = 비용 뺀 %
export function csCand(P, cost) { return (P || []).filter(p => p?.src === 'TEAM' && fin(p.ret)).map(p => ({ t: Date.parse(p.at), s: csPred(p), y: p.ret - cost })).filter(x => x.s != null); }
export function csReal(rows, T, mode) { // 나눠 판 거래는 하나로 (평균)
  const G = new Map(); for (const t of T || []) if (t?.pid && !t.gone && fin(t.pct) && (t.mode || 'dry') === mode) G.set(t.pid, [...(G.get(t.pid) || []), t.pct]);
  return (rows || []).filter(r => G.has(r.id)).map(r => { const v = G.get(r.id); return { t: r.at, s: r.s, yj: String(r.v || '').startsWith('tk:'), y: v.reduce((a, x) => a + x, 0) / v.length }; });
}
export const csBands = L => CS.bands.slice(0, -1).map((lo, i) => { const v = L.filter(x => csBand(x.s) === i), n = v.length; return { lo, hi: CS.bands[i + 1] - 1, n, win: n ? Math.round(v.filter(x => x.y > 0).length / n * 100) : null, won: n ? Math.round(v.reduce((a, x) => a + x.y, 0) / n * 1000) / 10 : null }; });
// 갈리나: 70↑ 와 50↓ 가 각각 50건↑ 이고 앞·뒤 절반 모두 70↑ 가 나을 때만 '갈림'
export function csJudge(L) {
  const S = [...L].sort((a, b) => a.t - b.t), av = v => (v.length ? v.reduce((a, x) => a + x.y, 0) / v.length : null), hi = S.filter(x => x.s >= 70), lo = S.filter(x => x.s < 50), n = Math.min(hi.length, lo.length);
  if (n < CSK.need) return { st: 'wait', n }; const h = S.length >> 1, d = P => { const a = av(P.filter(x => x.s >= 70)), b = av(P.filter(x => x.s < 50)); return a != null && b != null && a > b; };
  return { st: d(S.slice(0, h)) && d(S.slice(h)) ? 'yes' : 'no', n, plus: av(hi) > 0 };
}
const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString()}`, cl = v => (v > 0 ? 'zup' : v < 0 ? 'zdn' : '');
const tab = L => `<table class="zt"><tr><th>점수</th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${csBands(L).map(b => `<tr><td>${b.lo}~${Math.min(100, b.hi)}</td><td>${b.n}</td><td>${b.n ? `${b.win}%` : '–'}</td><td class="${cl(b.won)}">${b.n ? `${sg(b.won)}원` : '–'}</td></tr>`).join('')}</table>`;
const say = L => { const j = csJudge(L); return j.st === 'wait' ? `판단은 70점 이상과 50점 아래가 ${CSK.need}건씩 모이면 해요 (지금 ${j.n}건).` : j.st === 'no' ? '❌ 아직 점수대로 안 갈려요.' : j.plus ? '✅ 점수대로 갈리고, 70점 이상은 비용을 빼도 남아요.' : '🔸 점수대로 갈리지만, 70점 이상도 비용을 빼면 손해예요.'; };
let MEMO = null; // 후보 기록이 커서 1분에 한 번만 셈
export function csCard(cfg, { art = '', badge = '' } = {}, now = Date.now()) {
  const hd = `<div class="zc"><div class="zh">${art}<h3>🎯 새 확신 점수</h3>${badge}</div>`; if (!csOn(cfg)) return `${hd}<p class="empty">⚙ 설정에서 꺼 두었어요.</p></div>`; const md = cfg?.mode || 'dry';
  if (!MEMO || MEMO.md !== md || now - MEMO.at > 60e3 || now < MEMO.at) MEMO = { at: now, md, R: csReal(csBook().rows, trades(), md), C: csCand(preds(), roundTripPct(cfg)) };
  const { R, C } = MEMO;
  return `${hd}<p class="note">기록만 해요. 매수와 주문 금액에는 안 써요.</p><b>산 거래</b>${R.length ? tab(R) : '<p class="empty">다음 매수부터 모아요.</p>'}<p class="note">${say(R)}</p>`
    + `<details data-k="csc"${R.length ? '' : ' open'}><summary>회의 후보 (1시간 뒤 · 비용 뺌)</summary>${C.length ? tab(C) : '<p class="empty">아직 없어요.</p>'}<p class="note">${say(C)}</p></details><p class="note">재료: 차트 방향 40 · 팀 점수 25 · 흔들림 25 · 호가 차이 10</p></div>`;
}
export const _csReset = () => { MEMO = null; TRY.clear(); BUSY = false; };
