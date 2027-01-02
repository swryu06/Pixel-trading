// 🧪 v228.228 실험실 탭 (보기 + 연습 켜고 끄기만 · 주문 기능과 안 이어짐 · AI 0원)
//  실험칸: 순위표 · 지금 가상으로 들고 있는 것 · 최근 가상 매매 · 꺼 둔 신호 5개 · 유진 쿼터 켈리 비교 · 하준 1시간봉·첫 눌림 · 되살린 연습 · 나머지 연습 장치
//  무덤칸: 버렸거나 미뤄 둔 것 (지우지 않음) · 되살리면 실험칸에서 연습부터 (실전으로는 절대 안 감)
//  성적은 전부 이 기기의 기록에서 바로 셈 (코드에 숫자를 적어 두지 않음)
import { load, save } from './store.js';
import { TECH, TECH_BY } from './techlanes.js';
import { YG2, offOn } from './yjguard.js';
import { FLOW_TECH } from './desktech2.js';
import { I4_FAM as I4 } from './ind4.js';
import { YJ_KINDS } from './deskup.js';
import { leverRows } from './levers.js';
import { ZR, PX, zlLoad, zlRows, zlAcc, zlStat, zlOf, zlClean, zlCheck, zlFee, zlSmall, zlMode, modeTrades, betTrades, qkSum, qkSize, QK, pxCalc, zDay } from './zlabrec.js';
import { DW, dwLoad, dwStat } from './yjdipwait.js';
import { H4H, h4hLoad, h4hPairs } from './yjhold4.js'; // 🕓 v228.238
import { spLoad, latPairs, latBands, wtPairs } from './yjspeed.js'; // ⏱🧱 v228.232
import { HB, hbLoad } from './huntbtc.js'; // 🔥 v228.234
import { mlCard, mlOn } from './meetline.js'; import { moCard } from './meetone.js'; import { swCard } from './swing.js'; /* 🌊 v228.273 */ import { TU5, tuLoad } from './yjturtle.js'; import { aceBook, mcLog } from './meetcode.js'; import { keLine } from './ksease.js'; import { ttLine } from './twotier.js'; /* 🚦 v228.258 */ import { tfBook, tfHtml } from './talkfix.js'; import { reSum, reHtml } from './riskexp.js'; import { mnOn, mnHtml } from './minho.js'; import { lvOn, lvBook, lvHtml, lvFee } from './levlab.js'; import { csCard } from './confscore.js'; import { veNow, veHtml } from './voteexp.js'; import { ksBook, ksSum, ksOn, ksHtml } from './acesign.js'; // 🐢👔 v228.237
import { QT, quLoad, quPairs, trPairs, quTrim } from './yjquit.js';
import { zlArt, zlNick } from './zlabart.js';
import { fvLoad } from './yjfvg.js'; import { l3Load, l3Eval } from './yjlane3.js'; import { mlModel } from './yjml.js'; import { rotText } from './courtopt.js'; // 🕳🪦 v228.245
export const ZG = Object.freeze({ key: 'zlabGrave', rankN: 10, top: 8, grave: 100, liveMs: 5e3 });
const num = v => v != null && Number.isFinite(+v), esc0 = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const won = v => (v == null ? '—' : `${v > 0.05 ? '+' : v < -0.05 ? '−' : ''}${Math.abs(v).toFixed(1)}원`), won0 = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString()}원`;
const cls = v => (v > 0.05 ? 'zup' : v < -0.05 ? 'zdn' : ''), pct = v => (v == null ? '—' : `${Math.round(v * 100)}%`), md = t => (t ? zDay(t).slice(5).replace('-', '/') : ''), span = (a, b) => (a ? `${md(a)}~${md(b)}` : '기간 기록 없음');
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`, pxT = v => (v >= 100 ? Math.round(v).toLocaleString() : String(+v.toPrecision(4)));

import { hrGraveHtml } from './courttune.js'; // ⚖ v228.242
// ── 무덤 목록 (순수) ──
//  t: cfg = 설정으로 되살림(연습 값만) · px = 다시 세기 연습 · view = 비교 기록만 다시 봄 · keep·mode = 다시 센 성적만 남김 (단추 없음) · hold/ban = 보기만
export const GRAVE = Object.freeze([
  { id: 'yjDead', ko: '😴 유진 죽은 코인 거르기 (15분 0.45%↓)', t: 'ban', k: '폐기', why: '수수료 비중은 줄지만 매매수가 절반이 되고 1만원당 손익은 그대로' }, // 🪦 v228.238
  { id: 'yjRot', ko: '🔁 유진 연패 코인 48시간 빼기', t: 'ban', k: '폐기', why: '매매수가 절반이 되는데 손익은 그대로, 하위 코인까지 빼면 더 나쁨' },
  { id: 't5bb', ko: '📐 볼린저·RSI 되돌림', t: 'ban', k: '폐기', why: '1년 시험: 이익이 비용보다 작고 상승장만 골라도 더 나쁨' }, // 🪦 v228.237 유진 5대 기법
  { id: 't5pull', ko: '📐 추세 눌림목', t: 'ban', k: '폐기', why: '1년 시험: 비용을 빼기 전에도 손해' },
  { id: 't5tur', ko: '📐 터틀 원형 (필터 없음)', t: 'ban', k: '폐기', why: '1년 시험: 비용을 못 넘음 → 필터를 붙인 5번만 연습' },
  { id: 't5vwap', ko: '📐 VWAP + MACD', t: 'ban', k: '폐기', why: '1년 시험: 비용 빼기 전에도 손해, 다섯 중 꼴찌' },
  { id: 'inspRule', ko: '📏 다인 규칙 끄기', t: 'cfg', k: '폐기', why: '다인 감사를 끄면서 같이 뺌' },
  { id: 'inspGray', ko: '🌫 다인 회색 구간 절반 매수', t: 'cfg', k: '폐기', why: '다인 감사를 끄면서 같이 뺌' },
  { id: 'insp', ko: '🔍 다인 거부권', t: 'cfg', k: '폐기', why: '감사가 매수를 막아서 ⚙에서 끔' },
  { id: 'aceCode', ko: '🤖 승우 코드 판정', t: 'view', k: '폐기', why: '승우가 직접 결재하기로 하면서 뺌' },
  { id: 'voteEsc', ko: '⚖ 의견 갈리면 AI로', t: 'view', k: '폐기', why: '승우가 늘 직접 보게 돼 쓸 곳이 없어짐' },
  { id: 'tg100', ko: '🎯 목표 100% 익절', t: 'px', k: '폐기', why: '실제 빗썸 시세로 보니 지금 방식과 차이 없음' },
  { id: 'min06', ko: '📉 목표 0.6% 미만 제외', t: 'px', k: '폐기', why: '새 기록에서 효과 없음' },
  { id: 'rr12', ko: '⚖ 손익비 1.2배', t: 'px', k: '폐기', why: '새 기록에서 효과 없음' },
  { id: 'ts20', ko: '⏱ 20분 타임 스탑', t: 'px', k: '폐기', why: '검토에서 탈락' },
  { id: 'half', ko: '✂ 고정 절반 익절', t: 'px', k: '폐기', why: '검토에서 탈락' },
  { id: 'be35', ko: '🛟 +0.35% 본절 방어', t: 'keep', k: '폐기', why: '승률은 오르지만 크게 벌 거래를 일찍 잘라 손익비가 나빠짐' },
  { id: 'cd2', ko: '😴 2연패 3시간 쉬기', t: 'keep', k: '폐기', why: '매수가 크게 줄고 성적도 나빠져서 뺌' },
  { id: 'osc', ko: '🎰 오스카 그라인드 배팅', t: 'mode', k: '폐기', why: '이기면 늘리는 효과가 없었음 (금액만 흔들림)' },
  { id: 'am', ko: '🎰 파롤리 (안티 마틴게일) 배팅', t: 'mode', k: '폐기', why: '연승 배팅 효과가 없었음' },
  { id: 'ot', ko: '🎰 1-3-2-6 배팅', t: 'mode', k: '폐기', why: '파롤리와 같은 연승 배팅이라 같이 뺌' },
  { id: 'hu55', ko: '🔥 하준 매수 체결 60 → 55%', t: 'ban', k: '폐기', why: '더 사게 된 자리도 평균은 손해' },
  { id: 'huAmb', ko: '🔥 하준 애매한 자리 6,000원', t: 'ban', k: '폐기', why: '작게 사도 잃는 건 같음' },
  { id: 'huRet', ko: '🔥 하준 재지지 진입', t: 'ban', k: '폐기', why: '바로 사는 것보다 나빴음' },
  { id: 'huSq', ko: '🔥 하준 수축 뒤 초동 돌파', t: 'ban', k: '폐기', why: '지금 방식과 차이가 없었음' },
  { id: 'huStr', ko: '🔥 하준 BTC 강할 때 완화', t: 'ban', k: '폐기', why: '매수만 늘고 총손실이 커짐' },
  { id: 'cor8', ko: '🔗 상관계수 0.8↑ 크기 축소', t: 'ban', k: '폐기', why: '크기만 줄고 1만원당 손익은 더 나빠짐' },
  { id: 'low3', ko: '📉 직전 1~3분봉 저가 손절', t: 'ban', k: '폐기', why: '손절이 가까워져 더 자주 잘리고 좋아지지 않음' },
  { id: 'h4', ko: '🧱 저항선 여유 따라 크기 차등', t: 'hold', k: '보류', why: '혼자서는 효과가 작고 매도벽 기록이 없음' },
  { id: 'h1', ko: '👀 지켜봄 신호 절반 비중', t: 'hold', k: '보류', why: '나중에 다시 보기로 함' },
  { id: 'h2', ko: '⏳ 손절 지정가 3~5초', t: 'hold', k: '보류', why: '나중에 다시 보기로 함' },
  { id: 'h3', ko: '🪜 2단 분할', t: 'hold', k: '보류', why: '나중에 다시 보기로 함' },
  { id: 'b1', ko: '💧 물타기', t: 'ban', k: '금지', why: '잃는 돈이 커짐' },
  { id: 'b2', ko: '📉 코인 선물·숏', t: 'ban', k: '금지', why: '현물만 하기로 함' },
  { id: 'b3', ko: '🕳 손절 넓히기', t: 'ban', k: '금지', why: '손절선은 안 넓히기로 함' },
  { id: 'b4', ko: '🚀 급등 추격', t: 'ban', k: '금지', why: '꼭대기에서 사게 됨' },
  { id: 'protRel', ko: '🛡 보호 장치 자동 풀기', t: 'ban', k: '금지', why: '안전 장치는 자동으로 안 풂' },
]);
const G_BY = Object.fromEntries(GRAVE.map(g => [g.id, g]));
export const zgLoad = () => { let v; try { v = obj(load(ZG.key, null)); } catch { v = {}; } return { in: obj(v.in), out: obj(v.out) }; };
const panel = c => c?.inspectPanel ?? 'auto', sub = (c, k) => (['auto', 'off'].includes(c?.[k]) ? c[k] : 'shadow');
// 되살아나 있나 (연습 중) · 'live' = 이미 실전 설정이라 어느 칸에도 안 보임
export function revived(id, cfg = {}, g = zgLoad()) {
  const p = panel(cfg);
  if (id === 'insp') return p === 'off' ? false : p === 'auto' ? 'live' : true;
  if (id === 'inspRule' || id === 'inspGray') return p === 'off' || sub(cfg, id) === 'off' ? false : p === 'auto' && sub(cfg, id) === 'auto' ? 'live' : true;
  if (id === 'aceCode' && cfg.aceCode === true) return 'live';
  if (YG2.off.includes(id)) return !(g.out[id] > 0);
  return ['px', 'view'].includes(G_BY[id]?.t) && g.in[id] > 0;
}
// 설정으로 되살리기 → 바꿀 칸만 (연습 값 'shadow' 와 'off' 만 나옴 · 'auto' 는 절대 안 나옴: 증명돼도 실전이 안 되게)
export function gravePatch(id, on, cfg = {}) {
  if (G_BY[id]?.t !== 'cfg') return null;
  const off = panel(cfg) === 'off', now = k => (!off && sub(cfg, k) !== 'off' ? 'shadow' : 'off');
  if (panel(cfg) === 'auto') return null; // 실전으로 쓰는 중이면 여기서 안 건드림
  const p = { inspectPanel: 'shadow', inspRule: now('inspRule'), inspGray: now('inspGray') };
  if (id === 'insp') { if (!on) { p.inspectPanel = 'off'; p.inspRule = p.inspGray = 'off'; } } else { p[id] = on ? 'shadow' : 'off'; }
  return p;
}

// ── 순위 (순수): 실전 = 진짜 거래 · 연습 = 가상 기록 · 1만원 살 때마다 평균 손익으로 줄 세움 · 10번 미만은 순위 밖
const V_KO = { desk: '전담 데스크', sqzh: '볼린저 히스토그램', hunt: '하준 급등 사냥', meet: '회의 매수' };
export function zlRank({ trades = [], deskLog = {}, acc = { s: {} }, tst = {}, cfg = {} } = {}) {
  const out = [], by = {}, off = offOn(cfg) ? YG2.off : [];
  for (const t of trades) if (t?.mode === 'live' && !t.gone && num(t.pct)) { const v = String(t.via || ''); if (V_KO[v] || (v.startsWith('tk:') && TECH_BY[v.slice(3)])) (by[v] ||= []).push(+t.pct); }
  const add = (id, ko, fam, live, s) => { if (s.n) out.push({ id, ko, fam, live, ...s }); };
  for (const [v, ds] of Object.entries(by)) { const id = v.replace(/^tk:/, ''); if (!off.includes(id)) add(id, V_KO[v] || TECH_BY[id].ko, TECH_BY[id]?.fam || v, true, zlOf(ds)); }
  for (const T of TECH) if (off.includes(T.id) || !by['tk:' + T.id]) add(T.id, T.ko, T.fam, false, zlStat(acc.s[`${T.id}|${tst[T.id]?.v || 'B'}`]));
  const grp = (rows, k, ko, fam) => { const m = {}; for (const r of arr(rows)) if (num(r?.net) && ko(r[k])) (m[r[k]] ||= []).push(+r.net); for (const [id, ds] of Object.entries(m)) add(`v:${id}`, ko(id), fam, false, zlOf(ds)); };
  grp(deskLog.trows, 'id', id => FLOW_TECH.find(x => x.id === id)?.ko, 'book'); grp(deskLog.i4rows, 'id', id => I4[id]?.ko, 'sup'); grp(deskLog.yjRows, 'k', k => YJ_KINDS[k]?.ko.replace(/^\S+ /, ''), 'mkt');
  const s = (a, b) => b.per - a.per || b.n - a.n;
  return { rank: out.filter(x => x.n >= ZG.rankN).sort(s), few: out.filter(x => x.n < ZG.rankN).sort((a, b) => b.n - a.n) };
}
// 지금 가상 보유 (순수)
const srcKo = p => FLOW_TECH.find(x => x.id === p.id)?.ko || I4[p.id]?.ko || YJ_KINDS[p.k]?.ko.replace(/^\S+ /, '') || '데스크';
export function zlOpen(dl = {}) { return ['topen', 'i4open', 'yjOpen', 'open'].flatMap(k => arr(dl[k])).filter(p => p?.st === 'open' && p.e > 0 && p.tp > p.sp && p.sp > 0).sort((a, b) => b.at - a.at); }
export function zlDone(dl = {}) { return [...arr(dl.trows).map(r => ({ ...r, ko: srcKo(r) })), ...arr(dl.i4rows).map(r => ({ ...r, ko: srcKo(r) })), ...arr(dl.yjRows).map(r => ({ ...r, ko: srcKo(r) })), ...arr(dl.rows).map(r => ({ ...r, ko: '데스크' }))].filter(r => num(r.net) && r.t > 0).sort((a, b) => a.t - b.t); }

// ── 화면 ──
const badge = live => (live ? '<i class="zb zb-l">● 실전</i>' : '<i class="zb">◆ 연습</i>');
const rankRow = (r, i) => `<div class="zr"><b class="zn">${i ?? '·'}</b>${zlArt(r.id, r.fam)}<div class="zm"><b>${esc0(r.ko)}</b><span>${badge(r.live)}<em>${esc0(zlNick(r.id, r.fam))}</em></span></div><div class="zv ${cls(r.per)}"><b>${r.per > 0.05 ? '▲ ' : r.per < -0.05 ? '▼ ' : ''}${won(r.per)}</b><small>${r.n}번 · 승 ${pct(r.win)}</small></div></div>`;
export function rankHtml(R) {
  const top = R.rank.slice(0, ZG.top), more = R.rank.slice(ZG.top);
  return `<div class="zc"><h3>🏆 순위표 <small>1만원 살 때마다 평균 손익</small></h3>${top.map((r, i) => rankRow(r, i + 1)).join('') || '<p class="empty">아직 10번 넘은 전략이 없어요.</p>'}`
    + (more.length ? `<details data-k="rk"><summary>${top.length + 1}등부터 ${more.length}개 더 보기</summary>${more.map((r, i) => rankRow(r, top.length + i + 1)).join('')}</details>` : '')
    + (R.few.length ? `<details data-k="rf"><summary>아직 ${ZG.rankN}번이 안 돼 순위 밖 ${R.few.length}개</summary>${R.few.map(r => rankRow(r)).join('')}</details>` : '') + '<p class="note">실전은 진짜 거래, 연습은 가상 기록이에요. 비용을 뺀 값이고, 둘은 기간이 달라 똑같이 견줄 수는 없어요.</p></div>';
}
export function openHtml(ps, prices = {}, names = {}) {
  const row = p => {
    const px = +prices[p.m], ok = px > 0, w = Math.max(0, Math.min(100, ((ok ? px : p.e) - p.sp) / (p.tp - p.sp) * 100)), e = (p.e - p.sp) / (p.tp - p.sp) * 100, g = ok ? (px / p.e - 1) * 100 : null;
    return `<div class="zo"><div class="zoh"><b>${esc0(names[p.m] || String(p.m).replace('KRW-', ''))}</b><small>${esc0(srcKo(p))}</small><b class="${cls((g || 0) * 100)}">${g == null ? '시세 기다림' : pc(g)}</b></div><div class="zbar"><i style="left:${Math.max(0, Math.min(100, e)).toFixed(1)}%"></i>${ok ? `<u class="${g > 0 ? 'zup' : 'zdn'}" style="left:${w.toFixed(1)}%"></u>` : ''}</div><div class="zol"><span>손절 ${pxT(p.sp)}</span><span>산 값 ${pxT(p.e)}</span><span>목표 ${pxT(p.tp)}</span></div></div>`;
  };
  return `<h3>🔴 지금 가상으로 들고 있는 것 <small>${ps.length}개</small></h3>${ps.slice(0, 6).map(row).join('') || '<p class="empty">지금은 없어요. 신호가 나오면 여기 떠요.</p>'}${ps.length > 6 ? `<details data-k="op"><summary>${ps.length - 6}개 더 보기</summary>${ps.slice(6).map(row).join('')}</details>` : ''}`;
}
export function doneHtml(rs, names = {}, now = Date.now()) {
  const x = rs.slice(-100), today = rs.filter(r => zDay(r.t) === zDay(now)), T = zlOf(today.map(r => r.net)); let c = 0; const ys = [0, ...x.map(r => (c += +r.net * 100))], lo = Math.min(...ys), hi = Math.max(...ys), W = 320, H = 64, y = v => (H - 4 - (v - lo) / (hi - lo || 1) * (H - 8)).toFixed(1);
  const hm = t => new Date(t + 9 * 3600e3).toISOString().slice(11, 16);
  return `<div class="zc"><h3>📈 최근 가상 매매</h3><p class="note">오늘 ${T.n}번 · 이김 ${T.w} · 짐 ${T.n - T.w}${T.n ? ` · 1만원당 ${won(T.per)}` : ''}</p>`
    + (x.length > 1 ? `<svg class="zl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="최근 가상 매매 누적 손익"><path d="M0 ${y(0)}H${W}" class="z0"/><path d="${ys.map((v, i) => `${i ? 'L' : 'M'}${(i / (ys.length - 1) * W).toFixed(1)} ${y(v)}`).join('')}" class="z1"/></svg><p class="note">최근 ${x.length}번을 1만원씩 샀다면 합계 <b class="${cls(c)}">${won0(c)}</b></p>` : '<p class="empty">아직 끝난 가상 매매가 없어요.</p>')
    + x.slice(-6).reverse().map(r => `<div class="zd"><span>${r.net > 0 ? '✅' : '❌'} ${hm(r.t)} ${esc0(names[r.m] || String(r.m).replace('KRW-', ''))}</span><small>${esc0(r.ko)}</small><b class="${cls(r.net * 100)}">${pc(+r.net)}</b></div>`).join('') + '</div>';
}
const nums = s => `<div class="zg"><span>누적<b>${s.n}번</b></span><span>가상 승률<b>${pct(s.win)}</b></span><span>손익비<b>${s.rr == null ? '—' : s.rr.toFixed(2)}</b></span><span>1만원당<b class="${cls(s.per)}">${won(s.per)}</b></span></div>`;
const chips = c => `<div class="zk">${c.c.map(x => `<span class="${x.ok === true ? 'ok1' : x.ok === false ? 'no1' : ''}">${x.ok === true ? '✓' : x.ok === false ? '✗' : '·'} ${x.ko} <small>${x.txt}</small></span>`).join('')}</div>`;
export function sigHtml(ids, { acc, tst = {}, ctx = {} }) {
  return ids.map(id => {
    const T = TECH_BY[id], s = zlStat(acc.s[`${id}|${tst[id]?.v || 'B'}`]), c = zlCheck(s, ctx), bad = s.n >= ZG.grave && s.per < 0;
    return `<div class="zc zs"><div class="zh">${zlArt(id, T.fam)}<b>${esc0(T.ko)}</b>${c.ok ? '<i class="zb zb-o">제안 가능</i>' : bad ? '<i class="zb zb-x">무덤 후보</i>' : badge(false)}</div>${nums(s)}<details data-k="s-${id}"><summary>실전 전환 체크 ${c.c.filter(x => x.ok === true).length}/${c.c.length}</summary>${chips(c)}<p class="note">${s.t0 ? `${md(s.t0)}부터 셌어요. ` : ''}다 통과해도 저절로 실전이 되지는 않아요.</p><button type="button" class="btn" data-zl="bury" data-id="${id}">🪦 무덤으로</button></details></div>`;
  }).join('');
}
export function modeHtml(notes, seed) {
  const T = betTrades(notes), hd = `<div class="zc"><div class="zh">${zlArt('kellyq', 'mkt')}<h3>🎲 유진 쿼터 켈리 비교</h3>${badge(false)}</div>`; if (T.length < 5) return `${hd}<p class="empty">모으는 중 (${T.length}/5번) · 유진이 실제로 판 거래마다 쌓여요.</p></div>`;
  const row = (k, r) => `<tr><td>${k}</td><td class="${cls(r.pnl)}">${won0(r.pnl)}</td><td class="${cls(r.per)}">${won(r.per)}</td><td>${r.dd ? `−${r.dd.toLocaleString()}원` : '0원'}</td><td>${r.max.toLocaleString()}원</td></tr>`;
  return `${hd}<table class="zt"><tr><th>같은 거래 ${T.length}번</th><th>손익</th><th>1만원당</th><th>최대 낙폭</th><th>최대 금액</th></tr>${row('지금 등급', qkSum(T, x => x.krw))}${row('쿼터 켈리', qkSum(T, (x, h) => qkSize(h, seed)))}</table><p class="note">살 때 이미 끝난 최근 ${QK.n}번으로 정해요. 평균이 마이너스면 ${QK.lo.toLocaleString()}원, 많아도 ${QK.hi.toLocaleString()}원이에요. 진짜 금액은 지금 등급 그대로예요.</p></div>`;
}
const hbRow = (k, X) => qRow(k, X, X.length);
export function turHtml(d) {
  const X = d.rows.map(r => r[2]), h = d.rows.map(r => r[3]), av = h.length ? h.reduce((a, b) => a + b, 0) / h.length : null;
  return `<div class="zc"><div class="zh">${zlArt('yjtur', 'brk')}<h3>🐢 유진 터틀 + 추적 손절</h3>${badge(false)}</div>${X.length ? `<table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${hbRow('끝난 것', X)}</table>` : '<p class="empty">모으는 중이에요. BTC가 20일 평균 위일 때만 매시간 찾아요.</p>'}<p class="note">지금 가상으로 들고 있는 것 ${d.open.length}개${av == null ? '' : ` · 평균 ${av.toFixed(1)}시간 보유`}. 최근 4시간 BTC보다 센 상위 ${TU5.rsTop * 100}% 코인이 ${TU5.hi}시간 고점을 거래량과 함께 넘으면 산 것으로 쳐요. 최고가에서 ${TU5.trail}% 내리면 팔아요. 비용은 뺐어요.</p></div>`;
}
export function fvgHtml(d) {
  return `<div class="zc"><div class="zh">${zlArt('yjfvg', 'dip')}<h3>🕳 유진 빈 공간(FVG) 눌림</h3>${badge(false)}</div>${d.rows.length ? `<table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${hbRow('끝난 것', d.rows.map(r => r[2]))}</table>` : '<p class="empty">모으는 중이에요. 5분마다 거래대금 상위 20개를 봐요.</p>'}<p class="note">지금 가상으로 ${d.open.length}개 들고 있어요. 급하게 올라 비어 있는 값 구간까지 처음 눌렸다가 양봉으로 되오르면 산 것으로 쳐요. 비용을 뺀 값이에요.</p></div>`;
}
const verd = (j, left) => (j ? `<p class="cl"><b>판사</b> ${j.ok ? `✅ 통과 · 실전 전환을 검토할 만해요 (1만원당 ${won(j.gain)}). 실전은 아직 그대로예요.` : `❌ 기각 · ${esc0(j.no.join(' · '))}`}</p>` : `<p class="note">${left}</p>`);
let l3C = { k: '', r: null }; // 같은 기록이면 다시 계산 안 함
export async function lane3Calc(st = l3Load()) { const k = `${st.rows.length}|${st.rows.at(-1)?.join()}|${st.rows.filter(r => r[4] != null).length}`; if (l3C.k === k) return false; l3C = { k, r: await l3Eval(st.rows) }; return true; }
export function lane3Html(r) {
  const row = (k, x) => `<tr><td>${k}</td><td>${x.n}번</td><td>${pct(x.win)}</td><td class="${cls(x.per)}">${won(x.per)}</td><td>${x.n ? `${x.big}번` : '—'}</td></tr>`;
  return `<div class="zc"><div class="zh">${zlArt('yjlane3', 'sup')}<h3>🧩 같은 신호 3개까지 보유</h3>${badge(false)}</div>${r?.all?.n ? `<table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>1만원당</th><th>큰 손실</th></tr>${row('지금 (1개)', r.now)}${row('3개까지', r.all)}${row('더 산 것만', r.x)}</table>${verd(r.j, '더 산 것 30번, 전체 60번이 모이면 판결해요.')}` : '<p class="empty">모으는 중이에요. 유진이 같은 신호를 이미 들고 있어 못 산 것만 적어요.</p>'}<p class="note">결과를 기다리는 것 ${r?.wait || 0}개. 다른 매수 조건은 실전과 똑같이 봐요. 세 줄 모두 연습 채점 값이고 비용을 뺐어요. 큰 손실은 0.2% 넘게 잃은 거래예요.</p></div>`;
}
export function mlBetHtml(M) {
  const z = M?.res?.z, hd = `<div class="zc"><div class="zh">${zlArt('yjmlbet', 'mkt')}<h3>🎚 ML 차등 금액 70·100·150%</h3>${badge(false)}</div>`; if (!z?.n) return `${hd}<p class="empty">모으는 중이에요. 유진 ML이 첫 50건을 배운 뒤 산 거래부터 적어요.</p></div>`;
  const row = (k, x) => `<tr><td>${k}</td><td class="${cls(x.tot)}">${won0(x.tot)}</td><td class="${cls(x.per)}">${won(x.per)}</td><td>${x.mdd ? `−${x.mdd.toLocaleString()}원` : '0원'}</td></tr>`;
  return `${hd}<table class="zt"><tr><th>같은 거래 ${z.n}번</th><th>손익</th><th>1만원당</th><th>최대 낙폭</th></tr>${row('모두 100%', z.flat)}${row('70·100·150%', z.bet)}</table><table class="zt"><tr><th>승률 예측</th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${z.by.map((b, i) => `<tr><td>${['낮음', '중간', '높음'][i]} ${Math.round(b[0] * 100)}%</td><td>${b[1]}번</td><td>${pct(b[2])}</td><td class="${cls(b[3])}">${won(b[3])}</td></tr>`).join('')}</table>${verd(z.j, '50번이 모이면 판결해요.')}<p class="note">100%를 1만원으로 친 값이에요. 진짜 주문 금액은 안 바뀌어요.</p></div>`;
}
// 📏 v228.248 정배열 + VWAP 위 (유진이 실제로 산 거래를 나눠 보기만)
export function trendHtml(M) {
  const t = M?.res?.t, hd = `<div class="zc"><div class="zh">${zlArt('yjtrend', 'brk')}<h3>📏 정배열 + VWAP 위</h3>${badge(false)}</div>`, row = (k, x) => `<tr><td>${k}</td><td>${x.n}번</td><td>${x.n ? pct(x.win) : '—'}</td><td class="${x.n ? cls(x.per) : ''}">${x.n ? won(x.per) : '—'}</td></tr>`;
  return `${hd}${t?.n ? `<table class="zt"><tr><th>유진 실제 거래</th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${row('둘 다 맞음', t.on)}${row('아닌 거래', t.off)}${row('전체', t.all)}</table>${verd(t.j, '50번이 모이면 판결해요.')}` : '<p class="empty">모으는 중이에요. 이번 버전부터 산 거래가 끝나면 쌓여요.</p>'}<p class="note">살 때 5분봉 5EMA가 9EMA보다 위이고, 가격이 오늘 평균 체결가(VWAP)보다 위였는지로 나눠요. 이걸로 사거나 막지 않아요.</p></div>`;
}
export function aceHtml(b, K = null) {
  const v = f => b.rows.filter(f).map(r => r[4]), same = b.rows.filter(r => r[2] === r[3]).length;
  const T = `${b.rows.length ? `<table class="zt"><tr><th>1시간 뒤</th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${hbRow('Haiku 승우가 산 것', v(r => r[2] === 1))}${hbRow('코드라면 살 것', v(r => r[3] === 1))}${hbRow('Haiku 는 거절 · 코드는 매수', v(r => !r[2] && r[3]))}</table>` : '<p class="empty">모으는 중이에요. 승우가 결재할 때마다 쌓여요.</p>'}<p class="note">${b.rows.length ? `둘이 같은 답 ${same}/${b.rows.length}번. ` : ''}${K?.on ? '전환하기 전 1시간 뒤 비교예요. Haiku 를 안 부르니 더 쌓이지 않아요.' : `실제 매수는 Haiku 승우가 정하고, 코드 답은 비교만 해요. (채점 기다림 ${b.pend.length}번)`}</p>`;
  return ksHtml(K?.x || { n: 0 }, K?.b || { rows: [], since: 0 }, { on: !!K?.on, art: zlArt('acecode', 'brk'), pct, cmp: T, ease: K?.ke || '' });
}
export function mcHtml(L) {
  const X = L.filter(r => r.fn === 'meet').slice(-5).reverse(), KO = { REJECT: '기각', REDUCE: '줄여서', PASS: '통과' };
  return `<div class="zc"><h3>🧾 회의 코드 판정 근거 <small>최근 ${X.length}개</small></h3>${X.length ? X.map((r, i) => { const v = r.out?.decide_risk_verdict || {}; return `<details data-k="mc${i}"><summary>${esc0(String(r.m).slice(4))} · ${KO[v.verdict] || '—'} · ${esc0(arr(v.why).join(' · ').slice(0, 60))}</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:11px">${esc0(JSON.stringify(r, null, 1))}</pre></details>`; }).join('') : '<p class="empty">다음 회의부터 쌓여요.</p>'}</div>`;
}
export function hourHtml(d) {
  const R = d.rows, s = R.filter(r => r[3] === 'strong').map(r => r[2]), w = R.filter(r => r[3] === 'weak').map(r => r[2]);
  return `<div class="zc"><div class="zh">${zlArt('hour58', 'brk')}<h3>🕐 하준 1시간봉 마감 2분 전 돌파</h3>${badge(false)}</div>${R.length ? `<table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${hbRow('전체', R.map(r => r[2]))}${hbRow('BTC 강할 때', s)}${hbRow('BTC 약할 때', w)}</table>` : `<p class="empty">모으는 중이에요. 매시 58분쯤 확인해요.${d.pend.length ? ` (채점 기다림 ${d.pend.length}번)` : ''}</p>`}<p class="note">거래대금 상위 ${HB.topN}개가 앞 ${HB.prev}시간 고점 위 + 거래량 ${HB.volX}배↑ 면 산 것으로 쳐요. 하준과 같은 손절·목표로 ${HB.mm}분 채점하고 비용은 뺐어요.</p></div>`;
}
export function dip1Html(hs) {
  const X = arr(hs?.drows).filter(r => num(r?.net)).map(r => +r.net);
  return `<div class="zc"><div class="zh">${zlArt('hudip', 'dip')}<h3>↘ 하준 첫 눌림 반등</h3>${badge(false)}</div>${X.length ? `<table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${hbRow('첫 눌림', X)}</table>` : '<p class="empty">모으는 중이에요.</p>'}<p class="note">크게 오른 뒤 처음 눌렸다가 다시 오를 때 산 것으로 쳐요. 급등 사냥이 보는 기록과 같은 기록이에요.</p></div>`;
}
export function dipHtml(d) {
  const s = dwStat(d.rows), c = (k, x) => `<tr><td>${k}</td><td>${x.n}번</td><td>${pct(x.win)}</td><td class="${cls(x.per)}">${won(x.per)}</td></tr>`;
  return `<div class="zc"><div class="zh">${zlArt('dipwait', 'dip')}<h3>⏳ 급락 때 기다렸다 사기</h3>${badge(false)}</div>${s.n ? `<table class="zt"><tr><th>나쁜 순간 ${s.n}번</th><th>산 것</th><th>승률</th><th>신호당</th></tr>${c('바로 사기 (지금)', s.now)}${c('기다렸다 사기', s.wait)}</table>` : `<p class="empty">모으는 중이에요. 유진이 살 때마다 쌓여요. (채점 ${s.all}번 · 기다림 ${d.pend.length}번)</p>`}<p class="note">1분봉이 세게 내리는 중이거나 최근 ${DW.secs}초에 판 양이 더 많으면 나쁜 순간이에요. ${DW.wait}분 안에 아래꼬리가 생기거나 직전 봉 고가를 넘으면 산 것으로, 아니면 안 산 것(0원)으로 세요. 1만원씩 샀을 때 어림이에요.</p></div>`;
}
const qRow = (k, xs, n) => { const s = zlOf(xs); return `<tr><td>${k}</td><td>${n}번</td><td>${pct(s.win)}</td><td>${s.rr == null ? '—' : s.rr.toFixed(2)}</td><td class="${cls(s.per)}">${won(s.per)}</td></tr>`; }, qCut = X => X.reduce((s, x) => s + x.cut, 0), qTrim = X => { const t = quTrim(X); return t.k ? qRow(`🧹 큰 것 ${t.k}번 빼면`, t.xs, qCut(X) - t.k) : ''; };
const ms = v => (v == null ? '—' : v < 1000 ? `${Math.round(v)}ms` : `${(v / 1000).toFixed(1)}초`), mid = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
export function latHtml(notes, sp) {
  const P = latPairs(notes, sp.lat), all = Object.values(sp.lat);
  return `<div class="zc"><div class="zh">${zlArt('lat', 'trend')}<h3>⏱ 매수 지연 시간</h3>${badge(false)}</div>${all.length ? `<p class="note">신호 → 접수 <b>${ms(mid(all.map(x => x[0])))}</b> · 접수 → 체결 <b>${ms(mid(all.map(x => x[1])))}</b> (가운데값 · 매수 ${all.length}번)</p>` : ''}${P.length ? `<table class="zt"><tr><th>신호 → 체결</th><th>판 거래</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${latBands(P).map(b => qRow(b.ko, b.xs, b.xs.length)).join('')}</table>` : `<p class="empty">모으는 중이에요. 유진이 실전으로 사고팔 때마다 쌓여요. (매수 ${all.length}번)</p>`}<p class="note">지난 거래엔 이 시간이 안 적혀 있어서 지금부터 쌓아요. 늦게 산 거래가 더 지는지 보려는 표예요.</p></div>`;
}
export function wallTpHtml(notes, sp) {
  const A = wtPairs(notes, sp);
  return `<div class="zc"><div class="zh">${zlArt('walltp', 'mkt')}<h3>🧱 매도벽 1틱 앞 익절</h3>${badge(false)}</div>${A.length ? `<table class="zt"><tr><th>유진 거래 ${A.length}번</th><th>바뀜</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${qRow('지금 방식', A.map(x => x.d), 0)}${qRow('벽 앞 익절', A.map(x => x.x), qCut(A))}${qTrim(A)}</table>` : '<p class="empty">모으는 중이에요. 지금부터 실시간 호가로 쌓여요.</p>'}<p class="note">목표 앞에 20초 넘게 버틴 큰 매도벽이 보이면 그 1틱 아래에 판 것으로 세요. 매수호가가 그 값까지 와야 팔린 걸로 쳐요. 진짜 매도는 그대로예요.</p></div>`;
}
export function trailHtml(notes, qu) {
  const A = trPairs(notes, qu);
  return `<div class="zc"><div class="zh">${zlArt('trail03', 'trend')}<h3>📈 추적 스탑 −${QT.tr}%</h3>${badge(false)}</div>${A.length ? `<table class="zt"><tr><th>유진 거래 ${A.length}번</th><th>바뀜</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${qRow('지금 방식', A.map(x => x.d), 0)}${qRow('추적 스탑', A.map(x => x.x), qCut(A))}${qTrim(A)}</table>` : '<p class="empty">모으는 중이에요. 지난 거래부터 빗썸 1분봉으로 하나씩 채워요.</p>'}<p class="note">목표의 60%에 닿으면 안 팔고 +${QT.beTo}% 방어선을 둔 뒤, 고점에서 ${QT.tr}% 밀리면 판 것으로 세요. 🧹 줄은 제일 많이 좋아진 거래를 빼고 다시 센 값이에요. 이 줄도 지금보다 좋아야 진짜예요.</p></div>`;
}
export function hold4Html(notes, R) {
  const A = h4hPairs(notes, R), col = i => A.map(p => p.x[i]), gap = A.length ? (col(2).reduce((s, x) => s + x, 0) - col(1).reduce((s, x) => s + x, 0)) / A.length * 100 : null;
  return `<div class="zc"><div class="zh">${zlArt('hold4', 'trend')}<h3>🕓 유진 4시간 들고 가기</h3>${badge(false)}</div>${A.length ? `<table class="zt"><tr><th>같은 거래 ${A.length}번</th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${qRow('지금 방식', A.map(p => p.d), A.length)}${qRow('고정 익절 (원래 손절)', col(0), A.length)}${qRow('고정 익절 (손절 1.0%)', col(1), A.length)}${qRow('추적 −0.4% (손절 1.0%)', col(2), A.length)}</table><p class="note">추적 스탑만의 효과: 1만원당 <b class="${cls(gap)}">${won(gap)}</b> (손절과 시간이 같은 마지막 두 줄의 차이)</p>` : '<p class="empty">모으는 중이에요. 산 지 4시간이 지난 거래부터 하나씩 채워요.</p>'}<p class="note">추적은 +${H4H.arm.toFixed(1)}%에 닿으면 +${H4H.lock}%를 잠그고, 고점에서 ${H4H.trail}% 밀리면 판 것으로 세요. 진짜 매도는 그대로예요.</p></div>`;
}
export function quitHtml(notes, qu) {
  const A = quPairs(notes, qu), B = quPairs(notes, qu, false);
  return `<div class="zc"><div class="zh">${zlArt('quit20', 'mkt')}<h3>⏱ 20분 조기 정리</h3>${badge(false)}</div>${A.length ? `<table class="zt"><tr><th>유진 거래 ${A.length}번</th><th>바뀜</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${qRow('지금 방식', A.map(x => x.d), 0)}${qRow('조기 정리', A.map(x => x.x), qCut(A))}${qTrim(A)}${qRow('거래량 안 보면', B.map(x => x.x), qCut(B))}</table>` : '<p class="empty">모으는 중이에요. 지난 거래부터 빗썸 1분봉으로 하나씩 채워요.</p>'}<p class="note">산 지 ${QT.min}분까지 +${QT.up}%도 못 오르고 거래량이 사기 전의 절반 아래면 그때 판 것으로 세요. 진짜 매도는 그대로예요.</p></div>`;
}
const pxLine = p => (p?.base.n ? `${p.base.n}번 · 1만원당 ${won(p.alt.per)} (지금 방식 ${won(p.base.per)})${p.skip ? ` · 안 산 것 ${p.skip}번` : ''}` : '성적 기록 없음');
export function revHtml(id, { cfg, notes, z, g, lv }) {
  const x = G_BY[id], from = g.in[id] || 0; let b;
  if (x.t === 'px') { const p = pxCalc(id, notes, { p20: z.p20, cfg, from }); b = p.base.n ? `${nums(p.alt)}<p class="note">${md(from)}부터 유진 거래 ${p.base.n}번으로 견줌 · 지금 방식은 1만원당 ${won(p.base.per)}${p.skip ? ` · 안 산 것 ${p.skip}번` : ''}</p>` : '<p class="note">되살린 뒤 유진이 판 거래부터 세요. 아직 0번이에요.</p>'; }
  else { const l = lv.find(r => r.key === id); b = `<p class="note">${esc0(!l?.ev?.n ? '기록 모으는 중 (아직 0번)' : l.ev.txt || `${l.ev.n}번 모음`)}</p>`; }
  return `<div class="zc zs"><div class="zh">${zlArt(id, 'rev')}<b>${esc0(x.ko)}</b>${badge(false)}</div>${b}<button type="button" class="btn" data-zl="bury" data-id="${id}">🪦 무덤으로</button></div>`;
}
const levHtml = r => { const p = Math.max(0, Math.min(1, +r.ev?.prog || 0)); return `<div class="zw"><div><b>${esc0(r.ko)}</b><small>${r.ev?.n ? `${r.ev.n}번` : ''}${num(r.ev?.mean) ? ` · 평균 ${pc(+r.ev.mean)}` : ''}</small></div><div class="zp"><i style="width:${(p * 100).toFixed(0)}%"></i></div>${r.ev?.txt ? `<small>${esc0(r.ev.txt)}</small>` : ''}</div>`; };
function graveRow(x, { cfg, notes, z, lv, acc, tst, yt, qu }) {
  let when = '기간 기록 없음', res = '성적 기록 없음';
  if (x.t === 'px' || x.t === 'keep') { const p = pxCalc(x.id, x.id === 'cd2' ? yt : notes, { p20: z.p20, cfg, qu }); if (p.base.n) { when = span(p.t0, p.t1); res = `다시 셈: ${pxLine(p)}`; } }
  else if (x.t === 'sig') { const s = zlStat(acc.s[`${x.id}|${tst[x.id]?.v || 'B'}`]); if (s.n) { when = `${md(s.t0)}부터`; res = `${s.n}번 · 승 ${pct(s.win)} · 1만원당 ${won(s.per)}`; } }
  else { const l = lv.find(r => r.key === x.id); if (l?.ev?.n && l.ev.txt) res = l.ev.txt; else if (l?.ev?.n) res = `${l.ev.n}번${num(l.ev.mean) ? ` · 평균 ${pc(+l.ev.mean)}` : ''}`; }
  if (x.t === 'mode') { const T = modeTrades(notes, z.bt), r = T.length >= 5 ? zlMode(T, x.id) : null; if (r?.n) { when = span(T[0].a, T.at(-1).a); res = `다시 셈: 유진 거래 ${r.n}번 손익 ${won0(r.pnl)} · 1만원당 ${won(r.per)}`; } }
  const can = ['cfg', 'px', 'view', 'sig'].includes(x.t);
  return `<div class="zc zs zx"><div class="zh">${zlArt(x.id, 'rip')}<b>${esc0(x.ko)}</b><i class="zb zb-${x.k === '금지' ? 'x' : 'g'}">${x.k}</i></div><p class="zy">${esc0(x.why)}${x.id === 'yjRot' && rotText() ? `<br>${esc0(rotText())}` : ''}</p>${x.t === 'ban' ? '' : `<p class="note">${when} · ${esc0(res)}</p>`}${can ? `<button type="button" class="btn" data-zl="revive" data-id="${x.id}">🧟 되살리기 (연습만)</button>` : ''}</div>`;
}
const sigGrave = id => ({ id, ko: TECH_BY[id].ko, t: 'sig', k: '폐기', why: '실전에서 져서 끄고, 연습에서도 무덤으로 보냄' });
export function zlabModel({ cfg = {}, trades = [], now = Date.now() } = {}) {
  const z0 = zlLoad(), { st: z } = zlAcc(z0, (() => { try { return zlRows(); } catch { return []; } })()), dl = obj(load('deskLog', {})), notes = arr(load('yjlLog', [])), tst = obj(load('techLaneSt', {})?.st), g = zgLoad(); let lv = []; try { lv = leverRows(cfg, now); } catch { lv = []; }
  const sig = offOn(cfg) ? YG2.off : [], rv = GRAVE.filter(x => ['cfg', 'px', 'view'].includes(x.t) && revived(x.id, cfg, g) === true).map(x => x.id);
  const yt = trades.filter(t => t?.mode === 'live' && !t.gone && num(t.pct) && (/^tk:/.test(t.via) || t.via === 'desk' || t.via === 'sqzh')).map(t => { const c = Date.parse(t.at); return { m: t.market, c, a: Date.parse(t.opened) || c - (+t.holdMin || 0) * 60e3, d: +t.pct }; }); // 유진 진짜 거래 (일지 전체)
  return { cfg, now, yt, dip: dwLoad(), qu: quLoad(), sp: spLoad(), h4: h4hLoad(), hb: hbLoad(), tu: tuLoad(), fv: fvLoad(), ml: mlModel(), ab: aceBook(), ks: { on: ksOn(cfg), b: ksBook(), x: ksSum(trades), ke: (ttLine(cfg, trades) || keLine(cfg, trades)) }, mc: mcLog(), hu: obj(load('huntSt', {})), z, dl, notes, tst, g, lv, rv, acc: z, labSig: sig.filter(id => revived(id, cfg, g)), dead: [...sig.filter(id => !revived(id, cfg, g)).map(sigGrave), ...GRAVE.filter(x => ['hold', 'ban', 'keep', 'mode'].includes(x.t) || !revived(x.id, cfg, g))],
    wait: lv.filter(r => r.state === 'wait' && !rv.includes(r.key)), ctx: { clean: zlClean(z.hl, now), fee: zlFee(notes, cfg), small: zlSmall(load('blkCntLog', []), notes, now) }, rank: zlRank({ trades, deskLog: dl, acc: z, tst, cfg }) };
}
export function zlabHtml(M, seg = 'lab', { prices = {}, names = {}, cap = Infinity } = {}) {
  const part = f => { try { return f(); } catch { return '<div class="zc"><p class="empty">이 칸은 지금 못 그렸어요. 매매에는 영향이 없어요.</p></div>'; } }, nLab = M.labSig.length + M.rv.length + M.wait.length + 17;
  const head = `<div class="zseg"><button type="button" data-zl="seg" data-id="lab" class="${seg === 'lab' ? 'on' : ''}">🧪 실험칸 ${nLab}</button><button type="button" data-zl="seg" data-id="grave" class="${seg === 'grave' ? 'on' : ''}">🪦 무덤칸 ${M.dead.length}</button></div>`;
  if (seg === 'grave') return `${head}<p class="note">버린 것도 지우지 않고 모아 둬요. 되살리면 실험칸에서 연습부터 다시 해요.</p>${part(() => hrGraveHtml(esc0))}${M.dead.map(x => part(() => graveRow(x, M))).join('')}`;
  return `${head}<p class="note">여기 있는 건 전부 기록만 해요. 진짜 주문은 안 나가고 AI 비용도 0원이에요.</p>`
    + part(() => rankHtml(M.rank)) + `<div class="zc" id="zl-live">${part(() => openHtml(zlOpen(M.dl), prices, names))}</div>` + part(() => doneHtml(zlDone(M.dl), names, M.now))
    + (M.labSig.length ? `<h3 class="zt0">⛔ 꺼 둔 신호 ${M.labSig.length}개 <small>연습만</small></h3>${part(() => sigHtml(M.labSig, M))}` : '')
    + (M.rv.length ? `<h3 class="zt0">🧟 되살린 연습 ${M.rv.length}개</h3>${M.rv.map(id => part(() => revHtml(id, M))).join('')}` : '')
    + part(() => mlCard(M.cfg, { art: zlArt('swing', 'mkt'), badge: badge(mlOn(M.cfg)) })) + part(() => moCard(M.cfg)) + part(() => swCard(M.cfg, { art: zlArt('swing', 'mkt'), badge: badge(false) })) + part(() => csCard(M.cfg, { art: zlArt('confscore', 'mkt'), badge: badge(false) })) + part(() => lvHtml(lvBook(), { art: zlArt('levlab', 'mkt'), badge: badge(false), on: lvOn(M.cfg), mode: M.cfg.mode || 'dry' })) + part(() => modeHtml(M.notes, +M.cfg.capitalKRW || 0)) + part(() => turHtml(M.tu)) + part(() => fvgHtml(M.fv)) + part(() => lane3Html(l3C.r)) + part(() => mlBetHtml(M.ml)) + part(() => trendHtml(M.ml)) + part(() => aceHtml(M.ab, M.ks)) + part(() => { const on = ksOn(M.cfg) && M.cfg.talkFix !== 'off'; return tfHtml(tfBook(), { on, art: zlArt('talkfix', 'brk'), badge: badge(on) }); }) + part(() => reHtml(reSum(), { art: zlArt('riskexp', 'brk'), badge: badge(false), top: mnOn(M.cfg) ? mnHtml(reSum().c, load('journal', []), M.cfg.mode) : '' })) + part(() => veHtml(veNow(), { art: zlArt('votedup', 'brk'), badge: badge(false) })) + part(() => mcHtml(M.mc)) + part(() => hourHtml(M.hb)) + part(() => dip1Html(M.hu)) + part(() => quitHtml(M.notes, M.qu)) + part(() => trailHtml(M.notes, M.qu)) + part(() => hold4Html(M.notes, M.h4)) + part(() => dipHtml(M.dip)) + part(() => latHtml(M.notes, M.sp)) + part(() => wallTpHtml(M.notes, M.sp))
    + `<div class="zc"><h3>📋 나머지 연습 장치 <small>${M.wait.length}개</small></h3><details data-k="lv"><summary>목록 보기</summary>${part(() => M.wait.map(levHtml).join(''))}</details><p class="note">점수나 순위만 재는 장치라 들고 있는 코인은 없어요.</p></div>`;
}

// ── 앱에 붙이기 ──
export function setupZlab({ el, engine, cfgOf, trades, patch, names = () => ({}), cap = () => Infinity, ask = q => globalThis.confirm?.(q), say = () => {}, doc = globalThis.document } = {}) {
  let seg = 'lab', M = null, busy = false, px = {}, n = 0, msg = '';
  const on = () => el?.classList.contains('on') && !doc?.hidden, prices = () => ({ ...engine.prices, ...px });
  function render() {
    if (!el) return; const open = new Set([...el.querySelectorAll('details[open]')].map(d => d.dataset.k));
    lane3Calc().then(x => { if (x && on()) render(); }).catch(() => {});
    try { M = zlabModel({ cfg: cfgOf(), trades: trades() }); el.innerHTML = (msg ? `<p class="note zmsg">${esc0(msg)}</p>` : '') + zlabHtml(M, seg, { prices: prices(), names: names(), cap: cap() }); for (const d of el.querySelectorAll('details')) if (open.has(d.dataset.k)) d.open = true; }
    catch { el.innerHTML = '<p class="empty">실험실을 못 그렸어요. 매매에는 영향이 없어요.</p>'; }
  }
  async function live() {
    if (!on() || busy) return; n++; if (n === 1 || n === 3 || n === 6 || n % 12 === 0) { render(); return; } // 연 직후엔 서버 기록이 늦게 와서 몇 번 더 그림
    const ps = seg === 'lab' ? zlOpen(obj(load('deskLog', {}))) : []; if (seg !== 'lab') return;
    busy = true;
    try { const ms = [...new Set(ps.map(p => p.m))]; if (ms.length) for (const t of await engine.api.ticker(ms)) if (+t?.trade_price > 0) px[t.market] = +t.trade_price; } catch { /* 다음 번 */ } finally { busy = false; }
    const box = on() && el.querySelector('#zl-live'); if (box) { const o = box.querySelector('details')?.open; box.innerHTML = openHtml(ps, prices(), names()); const d = box.querySelector('details'); if (d && o) d.open = true; }
  }
  async function act(kind, id) {
    if (kind === 'levfee') { lvFee(id); render(); return; } // 🎚 v228.269 보기만 (수수료 바꿔 보기)
    const up = kind === 'revive', x = G_BY[id], sig = YG2.off.includes(id); if (!sig && (!x || !['cfg', 'px', 'view'].includes(x.t))) return;
    const ko = sig ? TECH_BY[id].ko : x.ko;
    if (!ask(up ? `${ko}: 실험칸에서 연습만 다시 할까요? (진짜 주문 없음 · AI 0원)` : `${ko}: 무덤칸으로 옮길까요? (기록은 안 지워요)`)) return;
    if (x?.t === 'cfg') { const p = gravePatch(id, up, cfgOf()); if (!p) return; const r = await patch(p); msg = r?.ok ? '' : `못 바꿨어요: ${r?.msg || '잠시 뒤 다시 눌러 주세요'}`; if (!r?.ok) return render(); }
    else { const g = zgLoad(); if (sig) { if (up) delete g.out[id]; else g.out[id] = Date.now(); } else if (up) g.in[id] = Date.now(); else delete g.in[id]; save(ZG.key, g); msg = ''; }
    try { say(up ? `🧟 ${ko}: 연습으로 되살렸어요 (진짜 주문은 안 해요).` : `🪦 ${ko}: 무덤칸으로 옮겼어요.`); } catch { /* 말만 */ }
    render();
  }
  el?.addEventListener('click', e => { const b = e.target?.closest?.('[data-zl]'); if (!b) return; if (b.dataset.zl === 'seg') { seg = b.dataset.id; msg = ''; render(); try { globalThis.scrollTo?.(0, 0); } catch { /* 화면 */ } live(); return; } b.disabled = true; act(b.dataset.zl, b.dataset.id).catch(() => {}).finally(() => { b.disabled = false; }); });
  const tm = setInterval(() => live().catch(() => {}), ZG.liveMs); tm?.unref?.();
  return { render() { n = -1; render(); live().catch(() => {}); }, act };
}
