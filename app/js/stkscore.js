// 📊 v228.209 주식 성적표 (대표님 "주식도 성적표 좀 넣어주고" · 보기만 · AI 0원 · 주문·장부를 하나도 안 바꿈)
//  서버 앱이 장부(미국 stockLive · 국내 stockKr)를 읽어 판 거래를 종목마다 세고, 폰엔 숫자만 보냄 ('sl' 의 sc · 키·주문 번호 없음)
//  손익은 장부에 적힌 값 그대로 (수수료·세금 뺀 값) · 아직 안 판 것은 '보유 중' 으로 따로
import { KR, KR_OLD } from './stockkr.js';

const fin = Number.isFinite, obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null), r2 = x => Math.round(x * 100) / 100;
const KN = Object.fromEntries([...KR.sleeves, ...KR_OLD].map(s => [s.t, s.name])), US = ['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL'];
export const SS = Object.freeze({ need: 30, memoMs: 30e3 });
// 판 거래 [{ s, pct, pnl }] → { n, w, m, pnl, by: [[종목, 번, 이긴 번, 평균%, 손익]] }
export function ssSum(xs) {
  const T = xs.filter(x => fin(x.pnl)), G = new Map();
  for (const x of T) { const g = G.get(x.s) || []; g.push(x); G.set(x.s, g); }
  const one = a => { const p = a.filter(x => fin(x.pct)); return [a.length, a.filter(x => x.pnl > 0).length, p.length ? r2(p.reduce((s, x) => s + x.pct, 0) / p.length) : null, r2(a.reduce((s, x) => s + x.pnl, 0))]; };
  const [n, w, m, pnl] = one(T);
  return { n, w, m, pnl, by: [...G].map(([s, a]) => [s, ...one(a)]).sort((a, b) => b[4] - a[4]) };
}
export function ssUs(st, live) {
  if (!obj(st) || st.v !== 2) return null;
  const T = (Array.isArray(st.trades) ? st.trades : []).filter(x => x?.side === 'sell' && US.includes(x.sym)).map(x => ({ s: x.sym, pct: x.netPct == null ? NaN : +x.netPct, pnl: fin(x.pnl) ? x.pnl : fin(x.netPct) && x.netPct > -100 ? x.usd - x.usd / (1 + x.netPct / 100) : NaN }));
  let open = 0, hold = 0;
  for (const w of Object.values(obj(st.w) || {})) for (const [s, b] of Object.entries(obj(w) || {})) { const c = +st.px?.[s]?.c; if (b?.qty > 0 && b.avgCost > 0) { hold++; if (c > 0) open += (c - b.avgCost) * b.qty; } }
  return { live: live ? 1 : 0, ...ssSum(T), hold, open: r2(open) };
}
export function ssKr(st, mode) {
  const b = obj(st?.bk?.[mode]); if (!b) return null;
  const T = (Array.isArray(st.journal) ? st.journal : []).filter(j => j?.ev === 'exit' && j.mode === mode && KN[j.t]).map(j => ({ s: j.t, pct: j.pnlPct == null ? NaN : +j.pnlPct, pnl: j.pnl == null ? NaN : +j.pnl }));
  let open = 0, hold = 0;
  for (const [t, x] of Object.entries(obj(b.sl) || {})) if (KN[t] && x?.qty > 0) { hold++; const p = +st.px?.[t]; if (p > 0 && x.cost > 0) open += p * x.qty - x.cost; }
  return { ...ssSum(T), hold, open: Math.round(open) };
}
export function ssBuild(load) {
  const g = k => { try { return obj(load(k, null)); } catch { return null; } }, L = g('stockLive'), on = !!L?.live?.on, K = g('stockKr');
  return { us: ssUs(on ? L : g('stockMock'), on), kr: ssKr(K, 'live'), sh: ssKr(K, 'shadow') };
}
export function ssMemo(load) { let at = 0, v = null; return (now = Date.now()) => { if (!at || now - at >= SS.memoMs || now < at) { at = now; try { v = ssBuild(load); } catch { v = null; } } return v; }; }
// 폰: 받은 값에서 숫자·아는 종목만 남김
export function ssIn(o) {
  if (!obj(o)) return null;
  const N = (v, d = 0) => (v !== null && v !== '' && typeof v !== 'boolean' && fin(+v) ? r2(+v) : d), I = v => Math.max(0, Math.min(9999, Math.round(N(v))));
  const one = (x, ok) => (obj(x) ? { n: I(x.n), w: I(x.w), m: N(x.m, null), pnl: N(x.pnl), hold: I(x.hold), open: N(x.open), ...(x.live === 1 ? { live: 1 } : {}), by: (Array.isArray(x.by) ? x.by : []).filter(r => Array.isArray(r) && ok(String(r[0]))).slice(0, 8).map(r => [String(r[0]), I(r[1]), I(r[2]), N(r[3], null), N(r[4])]) } : null);
  const kr = s => Object.hasOwn(KN, s);
  return { us: one(o.us, s => US.includes(s)), kr: one(o.kr, kr), sh: one(o.sh, kr) };
}
const sg = x => (x > 0 ? '+' : x < 0 ? '−' : ''), pc = x => (fin(x) && x !== null ? `${sg(x)}${Math.abs(x).toFixed(2)}%` : '—'), cl = x => (x > 0 ? 'up' : x < 0 ? 'dn' : '');
const krw = x => `${sg(x)}${Math.round(Math.abs(x)).toLocaleString('en-US')}원`, usd = x => `${sg(x)}$${Math.abs(x).toFixed(2)}`;
export function ssCard(v, sw = null, esc = s => String(s)) {
  const tb = (h, x, mo, nm = s => s) => {
    if (!x) return `<h3>${h}</h3><p class="note">아직 장부가 없어요.</p>`;
    const row = (k, n, w, m, p) => `<tr><td>${esc(k)}</td><td>${n}번</td><td>${n ? `${Math.round(w / n * 100)}%` : '—'}</td><td class="${cl(m)}">${pc(m)}</td><td class="${cl(p)}">${n ? mo(p) : '—'}</td></tr>`;
    return `<h3>${h}</h3>${x.n ? `<table class="sb"><tr><th>종목</th><th>판 횟수</th><th>승률</th><th>평균</th><th>손익</th></tr>${x.by.map(r => row(nm(r[0]), ...r.slice(1))).join('')}${row('합계', x.n, x.w, x.m, x.pnl)}</table>` : '<p class="note">아직 판 거래가 없어요.</p>'}${x.hold ? `<p class="note">보유 중 ${x.hold}종목 · 아직 안 판 손익 <b class="${cl(x.open)}">${mo(x.open)}</b></p>` : ''}`;
  };
  if (!v) return '<p class="empty">서버 앱이 새 버전으로 바뀌면 보여요.</p>';
  const n = s => KN[s] || s, s = sw?.st;
  return tb(`🇺🇸 미국 (${v.us?.live ? '🔴 실전' : '🟢 모의'})`, v.us, usd) + tb('🇰🇷 국내 3칸 (🔴 실전)', v.kr, krw, n) + tb('🇰🇷 국내 3칸 (🟢 연습)', v.sh, krw, n)
    + `<h3>🎯 유진 주식 (🟢 모의)</h3>${s?.n ? `<p class="note">판 횟수 ${s.n}번 · 승률 ${Math.round(s.win || 0)}% · 평균 <b class="${cl(s.avg)}">${pc(s.avg)}</b></p>` : '<p class="note">아직 판 거래가 없어요.</p>'}`
    + `<p class="note">미국·국내는 태민이 사고 지훈이 팔아요. 수수료·세금을 뺀 값이고 최근 기록만 세요. ${SS.need}번이 안 되면 실력인지 운인지 아직 몰라요.</p>`;
}
