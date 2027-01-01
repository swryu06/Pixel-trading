// 🧩 v228.246 유진 실험칸: 같은 신호 3개까지 보유 (기록만 · 주문 없음 · AI 0원)
//  지금 실전은 같은 신호로 1개만 들고 있음 → 그 한도에만 걸린 신호를 '샀다면'으로 적음
//  다른 관문(꺼 둔 신호 · 이미 가진 코인 · 손절 뒤 쉼 · 3연패 · 급등 · 거래대금 40위 · 매수 체결 55%)은 실전과 똑같이 봄
//  결과는 유진 연습 채점(techLaneLog)에서 가져옴 · 실제로 산 신호도 같은 채점으로 견줌 (자가 다르지 않게)
import { load, save, roWatch } from './store.js';
import { rowUnpack, tkIdOf, TK } from './techlanes.js';
import { tkLoad, tkNo } from './techrun.js';
import { isRt } from './tkbrk.js';
import { runUp, SG, buyShare } from './yjguard.js';
import { blackOf, topSet, YF } from './yjfinal.js';
import * as J from './journal.js';
import { OPT_CONFIG, boot2, luckTx, mddOf } from './courtopt.js';

export const LANE3_CONFIG = Object.freeze({
  max: 3, seeMs: 45e3, buyMs: 120e3, dropMs: 4 * 3600e3, keep: 600,  // 같은 신호 최대 보유 · 신호를 본 뒤 이 안에서만 판단 · 신호와 실제 매수 짝 · 결과가 안 오면 버림 · 남길 줄
  minX: 30, minN: 60, bigLoss: -0.2,                                 // 판결에 필요한 더 산 것 · 전체 건수 · 크게 진 것(%)
});
export const LANE3_KEY = 'yjLane3St';
const C0 = LANE3_CONFIG, arr = v => (Array.isArray(v) ? v : []), fin = v => v != null && Number.isFinite(+v), r1 = v => Math.round(v * 10) / 10, short = m => String(m).replace(/^KRW-/, ''), min = t => Math.round(t / 60e3);
// 줄: [종류 'L' 실제로 삼 | 'X' 더 샀다면, 신호, 코인, 신호 분, 결과 % | null 아직 | 'n' 지정가가 안 사짐]
export const l3Load = () => { let s = null; try { s = load(LANE3_KEY, null); } catch { s = null; } return { rows: arr(s?.rows).filter(r => Array.isArray(r) && r.length > 4) }; };

// 한도 말고 다른 까닭으로도 못 사나 ('' = 한도만 걸림) · 엔진은 안 바꿈: 같은 신호 보유만 다른 길로 보이게 한 겉모습으로 실전 관문을 그대로 부름
export function l3No(eng, g, R, s, extra, now, C = C0, no = tkNo) {
  const P = arr(eng.openAll?.() || eng.st?.positions), id = s.id, same = P.filter(p => tkIdOf(p.via) === id), mine = extra.filter(r => r[1] === id);
  if (!same.length) return 'free'; if (same.length + mine.length >= C.max) return 'full';
  if (extra.some(r => r[2] === short(s.m))) return 'held'; if (P.filter(p => tkIdOf(p.via)).length + extra.length >= TK.maxOpen) return 'open';
  const view = Object.create(eng, { cfg: { value: { ...eng.cfg, tkSurge: 'off' } }, openAll: { value: () => P.map(p => (same.includes(p) ? { ...p, via: 'desk' } : p)) } });
  const w = no(view, g, R, s, now); if (w) return w;
  const px = +R.ob?.[s.m]?.bid, u = runUp(R.B?.[s.m], px, now); if (eng.cfg?.tkSurge === 'on' && u && (u.u5 >= SG.m5 || u.u15 >= SG.m15)) return 'surge';
  if (eng.cfg?.yjBlack === 'on' && blackOf(J.trades(), s.m, now, eng.cfg.mode)) return 'black';
  const T = eng.cfg?.tkFlow55 === 'on' ? topSet(eng, now) : null; return T?.length && !T.includes(s.m) ? 'top' : '';
}
// 연습 채점 결과 찾기 (순수)
export function l3Fill(rows, log, now, C = C0) {
  let ch = 0; const by = new Map(); for (const a of arr(log)) { const r = rowUnpack(a); if (r?.s && !r.k && r.v === 'B') by.set(`${r.i}|${r.m}|${min(r.a)}`, r); }
  const out = []; for (const r of rows) { if (r[4] != null) { out.push(r); continue; } const z = by.get(`${r[1]}|${r[2]}|${r[3]}`); if (z) { ch = 1; out.push([...r.slice(0, 4), z.f && fin(z.d) ? z.d : 'n']); } else if (now - r[3] * 60e3 > C.dropMs) ch = 1; else out.push(r); }
  return { rows: out, ch };
}
const off = e => roWatch() || !!e?.roOn;
export async function l3Tick(eng, now = Date.now(), C = C0, no = tkNo) {
  const R = eng?.__tk; if (!R || off(eng) || eng.cfg?.mode !== 'live' || !eng.st?.positions) return ''; const S = (eng.__l3 ||= { seen: new Map(), busy: false, at: 0 }); if (S.busy) return ''; S.busy = true;
  try {
    for (const [k, t] of S.seen) if (now - t > 10 * 60e3) S.seen.delete(k);
    const sims = arr(R.sims).filter(q => q.v === 'B' && !q.o && !q.k && (!isRt(q.id) || q.q)), add = [], st = l3Load(), has = (i, m, t) => [...st.rows, ...add].some(r => r[1] === i && r[2] === m && r[3] === t);
    for (const p of eng.st.positions) { // 실제로 산 것 ↔ 그 신호
      const i = tkIdOf(p.via); if (!i || !(now - p.openedAt < C.buyMs)) continue;
      const q = sims.filter(x => x.id === i && x.m === p.market && p.openedAt >= x.a && p.openedAt - x.a <= C.buyMs).at(-1); if (q && !has(i, short(q.m), min(q.a))) add.push(['L', i, short(q.m), min(q.a), null]);
    }
    const fresh = sims.filter(q => now - q.a <= C.seeMs && !S.seen.has(`${q.id}|${q.m}|${q.a}`)); for (const q of fresh) S.seen.set(`${q.id}|${q.m}|${q.a}`, now);
    for (const q of fresh) {
      if (has(q.id, short(q.m), min(q.a)) || l3No(eng, tkLoad(), R, { id: q.id, m: q.m, at: q.a, e: q.e }, [...st.rows, ...add].filter(r => r[0] === 'X' && r[4] == null), now, C, no)) continue;
      if (eng.cfg.tkFlow55 === 'on') { let b = null; try { b = buyShare(await eng.api.ticks(q.m, 200), Date.now()); } catch { b = null; } if (!(b >= YF.pass)) continue; }
      add.push(['X', q.id, short(q.m), min(q.a), null]);
    }
    if (off(eng)) return ''; let F = { rows: st.rows, ch: 0 };
    if (now - S.at > 60e3 && st.rows.some(r => r[4] == null)) { S.at = now; F = l3Fill(st.rows, load(TK.logKey, []), now, C); }
    if (add.length || F.ch) save(LANE3_KEY, { rows: [...F.rows, ...add].slice(-C.keep) }); return add.length ? add.map(r => r[0]).join('') : F.ch ? 'fill' : '';
  } finally { S.busy = false; }
}

// ── 비교 + 판결 (지금 1개 vs 3개까지)
const sum = a => a.reduce((s, x) => s + x, 0), line = (D, C) => ({ n: D.length, per: D.length ? r1(sum(D) / D.length * 100) : null, win: D.length ? D.filter(d => d > 0).length / D.length : null, big: D.filter(d => d <= C.bigLoss).length, tot: Math.round(sum(D) * 100), mdd: Math.round(mddOf(D) * 100) });
export async function l3Eval(rows, C = C0, O = OPT_CONFIG) {
  const Z = rows.filter(r => fin(r[4]) && r[4] !== 'n').sort((a, b) => a[3] - b[3]), D = Z.map(r => +r[4]), b = Z.map(r => (r[0] === 'L' ? 1 : 0)), L = D.filter((_, i) => b[i]), X = D.filter((_, i) => !b[i]), out = { now: line(L, C), all: line(D, C), x: line(X, C), wait: rows.filter(r => r[4] == null).length };
  if (X.length < C.minX || Z.length < C.minN || !L.length) return out;
  const gain = ix => { let s = 0, t = 0, n = 0; for (const i of ix) { s += D[i]; if (b[i]) { t += D[i]; n++; } } return n ? s / ix.length - t / n : 0; }, B = await boot2(D.length, 1, (ix, o) => { o[0] = gain(ix); }, O), all = D.map((_, i) => i), h = D.length >> 1, d1 = gain(all.slice(0, h)), d2 = gain(all.slice(h)), p = B.p(0), q = k => out[k].big / out[k].n;
  const no = [p > O.pMax ? luckTx(p, B.two(0)) : '', !(d1 > 0) ? '앞 절반에서 더 나쁨' : '', !(d2 > 0) ? '뒤 절반에서 더 나쁨' : '', q('all') > q('now') ? '크게 지는 비율이 늘어남' : '', out.x.per < 0 ? '더 산 것이 손해' : ''].filter(Boolean);
  return { ...out, j: { p: Math.round(p * 1e4) / 1e4, two: B.two(0), gain: r1(B.g[0] * 100), no, ok: no.length ? 0 : 1 } };
}
export function l3Install(Engine) {
  const P = Engine?.prototype; if (!P || P.__l3In || typeof P.tick !== 'function') return; P.__l3In = 1; const t0 = P.tick;
  P.tick = Object.assign(function (...a) { try { l3Tick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); }, t0);
}
