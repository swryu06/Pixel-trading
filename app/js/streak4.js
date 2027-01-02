// 🐢 v228.281 회의 매수 연패 조절 (순수 · 승인 대기 없음 · 거래 일지만 보고 다시 계산해서 껐다 켜도 같음)
//  3연패 → 30분에 1건 (2번 연속 이기거나 최근 3번 합이 플러스면 풀림)
//  5연패 → 3시간 동안 60분에 1건 → 그 뒤에 산 거래가 2연패 또는 10건 평균 마이너스면 3시간 더 · 10건 평균이 0 이상이면 원래대로
//  완전히 멈추지 않음 · 손절과 매도는 아무 상관 없음 · 주문 금액은 안 바꿈 · 텔레그램은 바뀐 뒤 알림만
const num = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), ms = v => (num(v) ? v : Date.parse(v) || 0), H = 3600e3;
export const SK4 = Object.freeze({ n: 3, n2: 5, wins: 2, rec: 3, slowMs: 3 * H, again: 2, look: 10, gapMs: Object.freeze([0, 30 * 60e3, 60 * 60e3]), noteMs: 30 * 60e3 });
// 나눠 판 것은 한 거래로 (모두 판 때 · 손익은 금액 합, 없으면 %)
export function joinT(trades, mode) {
  const G = new Map(); for (const t of arr(trades)) { if (!t?.ai?.mo || t.gone || t.pct == null || !num(+t.pct) || (t.mode || 'dry') !== mode) continue; const k = t.pid || `${t.market}|${t.at}`, g = G.get(k); if (!g) G.set(k, { at: ms(t.at), op: ms(t.opened), p: [+t.pct], q: [+t.pnl], t }); else { g.p.push(+t.pct); g.q.push(+t.pnl); if (ms(t.at) >= g.at) { g.at = ms(t.at); g.t = t; } } }
  return [...G.values()].map(g => { const pct = g.p.reduce((a, x) => a + x, 0) / g.p.length, sum = g.q.reduce((a, x) => a + x, 0); return { at: g.at, op: g.op, pct, win: g.p.length > 1 && num(sum) ? sum > 0 : pct > 0, t: g.t }; }).sort((a, b) => a.at - b.at);
}
export function throttle(trades, mode = 'live', now = Date.now(), opens = []) {
  const T = joinT(trades, mode).filter(x => x.at <= now), ev = []; let on = false, loss = 0, run = [], rec = [], streak = [], since = 0, D = null; const E = (k, at, o = {}) => ev.push({ k, at, ...o });
  for (const x of T) {
    if (D) { // 5연패 뒤: 그 뒤에 산 거래만 봄
      if (x.op && x.op < D.from) continue; D.P.push(x.pct); if (x.win) D.l = 0; else { D.l++; streak.push(x.t); }
      const av = D.P.reduce((a, v) => a + v, 0) / D.P.length, bad = D.l >= SK4.again ? 'again' : D.P.length >= SK4.look && av < 0 ? 'mean' : '';
      if (bad) { const more = x.at < D.until; D = { from: x.at, until: x.at + SK4.slowMs, P: [], l: 0, ext: D.ext + 1 }; E('ext', x.at, { bad, more }); } else if (D.P.length >= SK4.look) { E('ok', x.at); D = null; loss = 0; run = []; on = false; streak = []; }
      continue;
    }
    if (x.win) { loss = 0; run = []; } else { loss++; run.push(x.t); }
    if (loss >= SK4.n2) { on = false; streak = run.slice(); since = x.at; D = { from: x.at, until: x.at + SK4.slowMs, P: [], l: 0, ext: 0 }; E('slow60', x.at); continue; }
    if (!on) { if (loss >= SK4.n) { on = true; rec = []; streak = run.slice(); since = x.at; E('slow30', x.at); } continue; }
    rec.push(x.pct); if (!x.win) streak = run.slice(); const r = rec.slice(-SK4.rec);
    if ((rec.length >= SK4.wins && rec.slice(-SK4.wins).every(v => v > 0)) || (r.length >= SK4.rec && r.reduce((a, v) => a + v, 0) > 0)) { on = false; loss = 0; run = []; E('ok', x.at); }
  }
  const lv = D ? (now < D.until ? 2 : 0) : on ? 1 : 0; if (D && !lv) E('end', D.until);
  const base = { on: lv > 0, level: lv, until: 0, wait: false, streak: lv ? streak : [], watch: !!D && !lv, ext: D?.ext || 0, slowUntil: lv === 2 ? D.until : 0, last: ev.at(-1) || null }; if (!lv) return base;
  const last = Math.max(0, ...T.map(x => x.op).filter(t => t > 0 && t <= now), ...arr(opens).filter(t => t > 0 && t <= now), since), until = Math.min(last + SK4.gapMs[lv], lv === 2 ? D.until : Infinity); // 마지막으로 산 때부터 (막 시작했으면 그때부터)
  return { ...base, since, until, wait: now < until };
}
// 사후 알림 글 (승인 단추 없음)
export function skText(e) {
  const tail = '\n승인은 필요 없어요. 손절과 매도는 그대로예요.'; if (!e) return '';
  return { slow30: `🐢 회의 매수 3연패: 30분에 1건만 사요.${tail}`, slow60: `🐢 회의 매수 5연패: 3시간 동안 60분에 1건만 사요.${tail}`, ext: `🐢 회의 매수 감속 ${e.more ? '3시간 연장' : '다시 3시간'}: ${e.bad === 'again' ? '또 2연패' : '10건 평균이 마이너스'}예요.${tail}`, end: '▶ 회의 매수 감속이 끝났어요. 다시 2연패하거나 10건 평균이 마이너스면 또 천천히 사요.', ok: '▶ 회의 매수가 원래 속도로 돌아왔어요.' }[e.k] || '';
}
// 새로 생긴 일만 (30분 안 · 이미 알린 것 뺌) → 글 | ''
export const skNew = (th, said, now = Date.now()) => { const e = th?.last; return e && e.at > (+said || 0) && now >= e.at && now - e.at <= SK4.noteMs ? skText(e) : ''; };
