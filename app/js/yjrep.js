// 📋 v228.207 유진 16개 신호 100번 보고 (대표님 요청 · 기록·알림만 — 매매 규칙은 그대로 · AI 0원 · 새 요청 0)
//  켜져 있는 신호 16개(📐 기술 길에서 꺼 둔 5개 뺌)로 산 실전 매매가 100번 끝나면 텔레그램으로 한 번:
//   더 끌 신호 후보 · 많이 출렁이던 코인을 뺐다면 · 살 때 매수 체결 55% 위/아래 · 자주 잃는 코인 / 잘 버는 코인
//  시작은 지금 규칙(v228.206)이 올라간 때부터 (예전 규칙으로 산 거래와 안 섞음)
import { load, save } from './store.js';
import { tkIdOf, TECH, TECH_BY } from './techlanes.js';
import { YG2, flowRows, flowStat } from './yjguard.js';
import { tgSend } from './notify.js';

const fin = Number.isFinite;
export const YR = Object.freeze({ key: 'yjRepSt', need: 100, from: Date.parse('2026-12-30T19:28:00+09:00'), sigMin: 5, coinMin: 3, top: 3, everyMs: 60e3 });
export const YR_IDS = Object.freeze(TECH.map(t => t.id).filter(id => !YG2.off.includes(id)));
const openAt = t => Date.parse(t?.opened) || 0;
export const yrTrades = trades => (Array.isArray(trades) ? trades : []).filter(t => t && t.mode === 'live' && !t.gone && fin(t.pct) && YR_IDS.includes(tkIdOf(t.via)) && openAt(t) >= YR.from);
const st = xs => { const n = xs.length, s = xs.reduce((a, x) => a + x, 0); return { n, w: xs.filter(x => x > 0).length, s, m: n ? s / n : 0 }; };
const group = (T, k) => { const m = new Map(); for (const t of T) { const g = k(t); if (!m.has(g)) m.set(g, []); m.get(g).push(t.pct); } return [...m].map(([id, xs]) => ({ id, ...st(xs) })); };
export function yrStat(trades, rows = flowRows()) {
  const T = yrTrades(trades), sig = group(T, t => tkIdOf(t.via)), coin = group(T, t => t.market).filter(c => c.n >= YR.coinMin), vol = new Map(rows.filter(r => fin(r[2])).map(r => [r[0], r[2]]));
  const V = T.filter(t => vol.has(t.pid)).sort((a, b) => vol.get(b.pid) - vol.get(a.pid)), cut = Math.floor(V.length / 3); // 출렁임 위 1/3
  return { all: st(T.map(t => t.pct)), off: sig.filter(s => s.n >= YR.sigMin && s.m < 0).sort((a, b) => a.s - b.s), few: sig.filter(s => s.n < YR.sigMin).length + YR_IDS.length - sig.length,
    vol: { n: V.length, line: cut ? vol.get(V[cut - 1].pid) : null, all: st(V.map(t => t.pct)), hi: st(V.slice(0, cut).map(t => t.pct)), rest: st(V.slice(cut).map(t => t.pct)) },
    flow: flowStat(rows, T), bad: coin.filter(c => c.s < 0).sort((a, b) => a.s - b.s).slice(0, YR.top), good: coin.filter(c => c.s > 0).sort((a, b) => b.s - a.s).slice(0, YR.top) };
}
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`, wr = o => (o.n ? `승률 ${Math.round(o.w / o.n * 100)}% · 평균 ${pc(o.s / o.n)}` : '기록 없음');
const coinKo = c => `${c.id.replace(/^KRW-/, '')} ${c.n}번 ${pc(c.m)}`;
export function yrText(r) {
  return [`📋 유진 신호 16개 · ${r.all.n}번 보고`, `전체: ${wr(r.all)} (비용 뺌)`,
    `① 더 끌 후보: ${r.off.length ? r.off.slice(0, 5).map(s => `${TECH_BY[s.id].ko} ${s.n}번 ${pc(s.m)}`).join(' · ') : '없음'}${r.few ? ` (${YR.sigMin}번이 안 돼 못 정한 신호 ${r.few}개)` : ''}`,
    `② 많이 출렁이던 코인 빼면: ${r.vol.hi.n ? `평균 ${pc(r.vol.all.m)} → ${pc(r.vol.rest.m)} (사기 전 1시간 폭 ${r.vol.line.toFixed(1)}%↑ ${r.vol.hi.n}번은 ${pc(r.vol.hi.m)})` : '기록 모자람'}`,
    `③ 살 때 매수 체결 ${YG2.pass}%↑: ${r.flow.hi.n}번 ${wr(r.flow.hi)}`, `    ${YG2.pass}% 아래: ${r.flow.lo.n}번 ${wr(r.flow.lo)}`,
    `④ 자주 잃는 코인: ${r.bad.map(coinKo).join(' · ') || '없음'}`, `    잘 버는 코인: ${r.good.map(coinKo).join(' · ') || '없음'}`,
    '규칙은 아직 안 바꿨어요. 신호마다 건수가 적어 참고용이에요.'].join('\n');
}
const sent = () => { try { return +load(YR.key, null)?.at || 0; } catch { return 0; } };
export function yrTick(eng, trades, now = Date.now(), send = tgSend) {
  if (sent() || yrTrades(trades).length < YR.need) return false;
  if (!send(yrText(yrStat(trades)), 'yjrep:100', eng?.cfg)) return false; // 텔레그램이 안 되면 다음에 다시
  save(YR.key, { at: now }); return true;
}
export function yrInstall(eng, { on = () => true, trades = () => [], setI = setInterval } = {}) {
  if (!eng || eng._yrI) return false; eng._yrI = 1;
  setI(() => { try { if (on() && !eng.roOn && !sent()) yrTick(eng, trades()); } catch { /* 다음 분 */ } }, YR.everyMs); return true;
}
export function yjRepCard(trades = [], esc = s => String(s)) {
  const r = yrStat(trades); return `<p class="note">📋 신호 16개 매매 ${Math.min(r.all.n, YR.need)}/${YR.need}번${sent() ? ' (텔레그램으로 보냈어요)' : '이 차면 텔레그램으로 한 번에 보고해요'}<br>자주 잃는 코인: ${esc(r.bad.map(coinKo).join(' · ') || '아직 없음')}<br>잘 버는 코인: ${esc(r.good.map(coinKo).join(' · ') || '아직 없음')}</p>`;
}
