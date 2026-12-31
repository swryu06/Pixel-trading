// ⏰ v228.227 1시간봉 마감 직전(56~59분) 참고 신호 · 지훈 감시 로그만 (사고파는 것은 안 바꿈 · AI 0원)
//  강한 이탈 = 지금 값이 1시간 EMA7 보다 0.3%↑ 아래 + 진행 중인 1시간봉이 음봉 · 코인마다 시간당 한 번
//  정각 뒤 실제 마감값을 같이 적음 → 마감도 이탈이었는지 셈 (이 신호가 맞는지 나중에 판단)
import { mtGet, ema } from './mtf.js';
import { load, save, roWatch } from './store.js';
export const HC = Object.freeze({ key: 'jhCloseLog', from: 56, n: 7, brk: 0.3, everyMs: 20e3, keep: 300, need: 20 });
const H = 3600e3, r2 = x => Math.round(x * 100) / 100, won = n => (+(+n).toPrecision(6)).toLocaleString('ko-KR');
export const hcRows = () => { const v = load(HC.key, null); return Array.isArray(v) ? v : []; };
// 순수: closes = 마감된 1시간봉 종가 · open = 진행 중인 봉 시가 · px = 지금 값
export function hcSig(closes, open, px) {
  if (!(px > 0) || !(open > 0) || (closes || []).length < HC.need) return null;
  const e = ema([...closes, px], HC.n).at(-1), d = (px / e - 1) * 100;
  return { e, d: r2(d), hit: d <= -HC.brk && px < open };
}
export const hcStat = rows => { const g = (rows || []).filter(r => r.c > 0); return { n: g.length, ok: g.filter(r => r.ok).length }; };
export async function hcTick(eng, now = Date.now()) {
  if (roWatch() || eng.roOn || !eng.api?.candles || eng.hcBusy) return 0;
  const min = Math.floor(now / 60e3) % 60, hr = Math.floor(now / H) * H, late = min >= HC.from;
  if (now - (eng.hcAt || 0) < HC.everyMs) return 0;
  if (!late && !(min < 10 && (eng.hcPend ?? 1))) return 0;
  eng.hcAt = now; eng.hcBusy = 1; let n = 0;
  try {
    if (late) {
      const ps = new Map(); for (const p of eng.st?.positions || []) if (p?.mode !== 'hand' && !p.srv && !ps.has(p.market)) ps.set(p.market, p);
      for (const [m, p] of ps) {
        const seen = (eng.hcSeen ||= {}); if (seen[m] === hr) continue;
        const b = await mtGet(eng.api, m, 60, 60, now, true), px = +eng.prices?.[m]; if (!b?.cur || b.cur.at !== hr) continue;
        const s = hcSig(b.done.map(x => x.c), b.cur.o, px); if (!s?.hit) continue;
        seen[m] = hr; n++; eng.hcPend = 1;
        save(HC.key, [...hcRows(), { at: now, h: hr, m, px, e: s.e, d: s.d }].slice(-HC.keep));
        eng.ui?.say?.('WATCH', `⏰ 참고: ${p.name || m.slice(4)} 1시간봉 마감 ${60 - min}분 전 · 지금 ${won(px)}원이 EMA7(${won(s.e)}원)보다 ${Math.abs(s.d)}% 아래예요. 기록만 하고 팔지는 않아요.`);
      }
    } else {
      const rows = hcRows(), wait = rows.filter(r => r.c == null && r.h < hr); let ch = 0;
      for (const r of wait) {
        if (now - r.h > 12 * H) { r.c = 0; ch = 1; continue; } // 꺼져 있던 사이 지난 줄은 채점 안 함
        const b = await mtGet(eng.api, r.m, 60, 60, now, true), i = b?.done.findIndex(x => x.at === r.h) ?? -1; if (i < HC.need) continue;
        const e = ema(b.done.slice(0, i + 1).map(x => x.c), HC.n).at(-1), c = b.done[i].c; Object.assign(r, { c, ce: e, ok: c <= e * (1 - HC.brk / 100) ? 1 : 0 }); ch = 1; n++;
        const s = hcStat(rows); eng.ui?.say?.('WATCH', `⏰ ${r.m.slice(4)} 1시간봉 마감 ${won(c)}원 · ${r.ok ? '이탈 그대로 마감' : '마감 전에 되돌림'} (지금까지 ${s.n}번 중 ${s.ok}번 그대로 마감).`);
      }
      if (ch) save(HC.key, rows);
      eng.hcPend = rows.some(r => r.c == null) ? 1 : 0;
    }
  } finally { eng.hcBusy = 0; }
  return n;
}
export function hcInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__hc || !P.tick) return; P.__hc = 1;
  const t0 = P.tick; P.tick = function (...a) { try { hcTick(this).catch(() => {}); } catch { /* 참고만 */ } return t0.apply(this, a); };
}
