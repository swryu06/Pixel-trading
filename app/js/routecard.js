// 👥 v228.119 루트별 매수 성적표 (대표님 요청: "유진 루트 · 승우 루트 · 하준 루트 이렇게 승률 보여줘")
//  · 끝난 거래(지금 모드만 · 수동 정리 gone 뺌)를 '누가 샀나'(산 길 via → 직원)로 묶음
//  · 승우는 회의 기본 / 👔 매수 늘리기(꼬리표 ai.am 1·2·3·5·6) / ⏳🧱 조건 주문(4·7) 으로 나눔
//  · 비용 뺀 평균 = 거래 pct (엔진이 수수료·절반 익절까지 합쳐 적은 실제 수익률 · 유진 성적표와 같은 셈)
//  · 서버 → 폰 작게 (≤1.5KB · rcSlim/rcIn) · 기록만 (매매는 안 바꿈 · AI 0원)
import { LANE, kstDay } from './groupreview.js';
import { dispName } from './names.js';
import { mkEnt } from './tkmaker.js'; // ⚡ v228.133 스캘핑 칸: 🎯 기술 길 지정가 시도 (사짐·못 삼·달아남·조금)

export const RC = Object.freeze({ max: 1500, low: 5, subMax: 6 });
// 루트 id → [직원 키, 아이콘, 이름(직원 없을 때)]
export const RC_ROUTES = Object.freeze({
  yj: ['DESK', '🎯'], sw: ['ACE', '👔'], hj: ['TAPE', '⚡'], di: ['BLITZ', '📝'], mj: ['TARO', '🧠'],
  gd: ['SIM', '🧮', '그리드'], nv: ['NOVA', '🆕'], jh: ['WATCH', '👀'], etc: ['', '❔', '기타'],
});
export const RC_MAIN = Object.freeze(['yj', 'sw', 'hj', 'di', 'mj']);
const K2R = { DESK: 'yj', ACE: 'sw', TAPE: 'hj', BLITZ: 'di', ZEN: 'di', INSP: 'di', TARO: 'mj', SIM: 'gd', NOVA: 'nv' };
// LANE 에 없는 코드 매수 길 (codeBuy who) · 회의 종류(meetKind: 박스 돌파·뉴스·테마·급등·상장·바이낸스 → 승우 회의) · 📐 매매법 17개(s2code)는 코드 길(민재)
//  (upbit 은 LANE 이 ⚡ 하준 업비트 선행으로 먼저 잡음)
const EXTRA = { hunt: 'TAPE', sqzh: 'DESK', btclead: 'BLITZ', s2code: 'TARO', surge: 'ACE', listing: 'ACE', binance: 'ACE', breakout: 'ACE', news: 'ACE', theme: 'ACE', scout: 'ACE', zo: 'ACE' };
const AM_MORE = new Set(['1', '2', '3', '5', '6']), AM_COND = new Set(['4', '7']);
const SW_SUB = { base: '회의 기본', more: '👔 매수 늘리기', cond: '⏳🧱 조건 주문' };
const fin = Number.isFinite;

// 거래 → { r: 루트 id, s: 작은 줄 id }
export function routeOf(t) {
  const v = typeof t?.via === 'string' && t.via ? t.via : 'meet';
  if (v.startsWith('tk:')) return { r: 'yj', s: 'tk' };
  const k = LANE[v]?.[1] || EXTRA[v] || '';
  if (k === 'WATCH') return v === 'reentry' ? { r: 'jh', s: v } : { r: 'etc', s: v };
  const r = K2R[k] || 'etc';
  if (r === 'sw') { const am = String(t?.ai?.am || ''); return { r, s: AM_COND.has(am) ? 'cond' : AM_MORE.has(am) ? 'more' : 'base' }; }
  return { r, s: v.slice(0, 12) };
}

const acc = () => ({ dn: 0, wn: 0, ww: 0, wp: 0, ws: 0, an: 0, aw: 0, as: 0 });
const add = (a, t, d0, wk) => {
  const ta = Date.parse(t.at) || 0, p = +t.pct, pnl = +t.pnl || 0;
  a.an++; if (p > 0) a.aw++; a.as += pnl;
  if (ta >= wk) { a.wn++; if (p > 0) a.ww++; a.wp += p; a.ws += pnl; if (kstDay(ta) === d0) a.dn++; }
};
// [id, 오늘 n, 7일 n, 7일 승률%, 7일 평균%, 7일 합계원, 전체 n, 전체 승률%, 전체 합계원]
const row = (id, a) => [id, a.dn, a.wn, a.wn ? Math.round(a.ww / a.wn * 100) : null, a.wn ? Math.round(a.wp / a.wn * 100) / 100 : null, Math.round(a.ws), a.an, a.an ? Math.round(a.aw / a.an * 100) : null, Math.round(a.as)];

// ⚡ v228.133 스캘핑 칸 (7일 · 루트마다 + 🎯 📐 기술 길): [열쇠, 미체결률%, 실제 슬리피지%, 시간 손절%, 평균 보유 분, 비용 뺀 순익 원, 지정가 시도 수]
//  미체결률 = 지정가 시도 중 못 삼(달아남 포함) · 슬리피지 = 산 평균 ÷ 길이 정한 값 − 1 (측정 칸 drift · 기술 길은 시도 기록) · 시간 손절 = 시간·제자리·20/60분 정리
export const RC_TIME = /^(time|scalptime|scalpmax|stale|sqzhmax)$/;
const r2 = x => Math.round(x * 100) / 100;
export function rcScalp(ts = [], ent = [], wk = 0, md = '') {
  const A = {}, put = k => (A[k] ||= { n: 0, tm: 0, hn: 0, hs: 0, net: 0, sn: 0, ss: 0, at: 0, un: 0 });
  const seen = new Set();
  for (const e of Array.isArray(ent) ? ent : []) {
    if (!Array.isArray(e) || !(+e[0] >= wk) || ![0, 1, 2, 3].includes(e[2]) || (md && e[5] && e[5] !== (md === 'live' ? 'live' : 'dry'))) continue; // 지금 모드만 (모드 칸이 없는 줄은 셈)
    const { r, s } = routeOf({ via: e[1] }), ks = [r, ...(s === 'tk' ? [`${r}.tk`] : [])];
    for (const k of ks) { const a = put(k); a.at++; if (e[2] === 1 || e[2] === 2) a.un++; if ((e[2] === 0 || e[2] === 3) && fin(e[3])) { a.sn++; a.ss += +e[3]; } }
    if (e[4]) seen.add(String(e[4]));
  }
  for (const t of ts) {
    if (!(Date.parse(t.at) >= wk)) continue;
    const { r, s } = routeOf(t), ks = [r, ...(s === 'tk' ? [`${r}.tk`] : [])];
    for (const k of ks) {
      const a = put(k); a.n++; a.net += +t.pnl || 0;
      if (RC_TIME.test(String(t.why || '')) || RC_TIME.test(String(t.restWhy || ''))) a.tm++;
      if (fin(+t.holdMin) && t.holdMin !== null) { a.hn++; a.hs += +t.holdMin; }
      if (fin(+t.drift) && t.drift !== null && !seen.has(String(t.pid || ''))) { a.sn++; a.ss += +t.drift; }
    }
  }
  return Object.entries(A).filter(([, a]) => a.n || a.at).map(([k, a]) => [k, a.at ? Math.round(a.un / a.at * 100) : null, a.sn ? r2(a.ss / a.sn) : null, a.n ? Math.round(a.tm / a.n * 100) : null, a.hn ? Math.round(a.hs / a.hn) : null, Math.round(a.net), a.at]);
}
export function rcView(cfg = {}, now = Date.now(), { trades = [], ent = null } = {}) {
  const md = cfg.mode || 'dry';
  const ts = (Array.isArray(trades) ? trades : []).filter(t => t && !t.gone && fin(+t.pct) && t.pct !== null && typeof t.at === 'string' && (t.mode || 'dry') === md);
  const d0 = kstDay(now), wk = now - 7 * 864e5;
  const R = {}, top = { dn: 0, ds: 0, wn: 0, ws: 0, ww: 0 };
  for (const t of ts) {
    const { r, s } = routeOf(t), x = R[r] ||= { a: acc(), s: {} };
    add(x.a, t, d0, wk); add(x.s[s] ||= acc(), t, d0, wk);
    const ta = Date.parse(t.at) || 0;
    if (ta >= wk) { top.wn++; if (+t.pct > 0) top.ww++; top.ws += +t.pnl || 0; if (kstDay(ta) === d0) { top.dn++; top.ds += +t.pnl || 0; } }
  }
  for (const id of RC_MAIN) R[id] ||= { a: acc(), s: {} };
  const rows = Object.entries(R).map(([id, x]) => [...row(id, x.a), Object.entries(x.s).map(([sid, a]) => row(sid, a)).sort((p, q) => q[5] - p[5] || q[6] - p[6]).slice(0, RC.subMax)]);
  rows.sort((p, q) => (q[2] > 0) - (p[2] > 0) || q[5] - p[5] || q[6] - p[6] || RC_MAIN.indexOf(p[0]) - RC_MAIN.indexOf(q[0]));
  let sc = []; try { sc = rcScalp(ts, ent ?? mkEnt(), wk, md); } catch { sc = []; }
  return { md, top: [top.dn, Math.round(top.ds), top.wn, Math.round(top.ws), top.ww], r: rows, sc };
}
// 📱 폰·서버 둘 다 렌더/전송마다 일지 전체를 다시 훑지 않게: 같은 모드 · 같은 일지(길이·끝 거래) · 같은 분이면 저장된 값
let C0 = null;
export function rcViewC(cfg = {}, now = Date.now(), { trades = [], ent = null } = {}) {
  const a = Array.isArray(trades) ? trades : [], z = a[a.length - 1], E = ent ?? (() => { try { return mkEnt(); } catch { return []; } })();
  const k = `${cfg.mode || 'dry'}|${a.length}|${z?.at || ''}|${z?.pnl ?? ''}|${a[0]?.at || ''}|${Math.floor(now / 60e3)}|${E.length}|${E[E.length - 1]?.[0] || ''}`;
  if (C0?.k === k && C0.a === a.length) return C0.v;
  const v = rcView(cfg, now, { trades: a, ent: E }); C0 = { k, a: a.length, v }; return v;
}

const B = o => new TextEncoder().encode(JSON.stringify(o)).length;
export function rcSlim(v, max = RC.max) {
  if (!v || !Array.isArray(v.r)) return null;
  const o = { md: v.md, top: [...(v.top || [])], r: v.r.map(r => { const a = r.slice(0, 9), s = Array.isArray(r[9]) ? r[9] : []; return s.length > 1 || (s.length && r[0] === 'sw') ? [...a, s.map(x => [...x])] : a; }) };
  if (Array.isArray(v.sc) && v.sc.length) o.sc = v.sc.map(x => [...x]); // ⚡ v228.133
  const scFit = () => { if (o.sc) { const ids = new Set(o.r.map(r => r[0])); o.sc = o.sc.filter(x => ids.has(String(x[0]).split('.')[0])); if (!o.sc.length) delete o.sc; } };
  // 너무 크면: 작은 줄을 뒤(손해 큰 쪽)부터 하나씩 → 주요 5명 아닌 뒤 루트 (주요 5명은 늘 남김 · 스캘핑 칸은 남은 루트만)
  while (B(o) > max) {
    const w = [...o.r].reverse().find(r => Array.isArray(r[9]));
    if (w) { w[9].pop(); if (!w[9].length) w.length = 9; continue; }
    let i = o.r.length - 1; while (i >= 0 && RC_MAIN.includes(o.r[i][0])) i--;
    if (i < 0) { if (o.sc) { o.sc.pop(); if (!o.sc.length) delete o.sc; continue; } break; }
    o.r.splice(i, 1); scFit();
  }
  return o;
}

export function rcIn(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.r)) return null;
  const nm = v => (v == null || v === '' || !fin(+v) ? null : +v), n0 = v => nm(v) || 0;
  const id = v => String(v ?? '').replace(/[^A-Za-z0-9:_-]/g, '').slice(0, 12);
  const rw = r => [id(r[0]), n0(r[1]), n0(r[2]), nm(r[3]), nm(r[4]), n0(r[5]), n0(r[6]), nm(r[7]), n0(r[8])];
  const r = x.r.filter(a => Array.isArray(a) && RC_ROUTES[a[0]]).slice(0, 12).map(a => { const o = rw(a); if (Array.isArray(a[9])) o.push(a[9].filter(Array.isArray).slice(0, RC.subMax).map(rw)); return o; });
  const sc = (Array.isArray(x.sc) ? x.sc : []).filter(a => Array.isArray(a) && (RC_ROUTES[a[0]] || /^[a-z]{2,3}\.tk$/.test(String(a[0])) && RC_ROUTES[String(a[0]).split('.')[0]])).slice(0, 14).map(a => [String(a[0]), nm(a[1]), nm(a[2]), nm(a[3]), nm(a[4]), n0(a[5]), n0(a[6])]); // ⚡ v228.133
  return { md: ['dry', 'live', 'hand'].includes(x.md) ? x.md : 'dry', top: [0, 1, 2, 3].map(i => n0((x.top || [])[i])).concat(Array.isArray(x.top) && x.top.length > 4 ? [n0(x.top[4])] : []), r, sc };
}
export const rcSumC = (eng, now = Date.now(), o = {}) => rcSlim(rcViewC(eng?.cfg || {}, now, o));

// ── 글자 · 화면
const won = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(Math.round(+x || 0)).toLocaleString('ko-KR')}원`;
const pc = x => (x == null ? '—' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(2)}%`);
const wr = x => (x == null ? '—' : `${x}%`);
export const rcName = id => { const d = RC_ROUTES[id]; if (!d) return id; return `${d[1]} ${d[2] || dispName(d[0])}`; };
export function rcSubName(rid, sid) {
  if (rid === 'sw' && SW_SUB[sid]) return SW_SUB[sid];
  if (sid === 'tk') return '📐 기술 길';
  return LANE[sid]?.[0] || ({ hunt: '🔥 사냥', sqzh: '🗜 스퀴즈', btclead: '🔗 BTC 선행' })[sid] || sid;
}
const col = v => (v > 0 ? '#1f7a3a' : v < 0 ? '#b3261e' : 'inherit');

export function rcSumHtml(v, esc = s => String(s)) {
  const live = (v?.r || []).filter(r => r[2] > 0);
  const t = v?.top || [0, 0, 0, 0];
  if (!live.length) return `<p class="note"><b>오늘 ${t[0]}건 · 7일 ${t[2]}건</b> · 7일 매매 아직 없음</p>`;
  const by = [...live].sort((a, b) => b[5] - a[5]), best = by[0], worst = by.at(-1);
  const w = t.length > 4 ? t[4] : live.reduce((a, r) => a + Math.round((r[3] || 0) * r[2] / 100), 0); // 예전 서버(4칸)면 줄에서 셈
  return `<p class="note"><b>오늘 ${t[0]}건 ${esc(won(t[1]))} · 7일 ${t[2]}건 ${esc(won(t[3]))} · 승률 ${t[2] ? Math.round(w / t[2] * 100) : 0}%</b><br>`
    + `👍 제일 잘함 ${esc(rcName(best[0]))} ${esc(won(best[5]))}${best[2] < RC.low ? ' (표본 적음)' : ''}`
    + (by.length > 1 ? ` · 👎 제일 못함 ${esc(rcName(worst[0]))} ${esc(won(worst[5]))}${worst[2] < RC.low ? ' (표본 적음)' : ''}` : '') + '</p>';
}

export function rcCardHtml(v0, esc = s => String(s)) {
  const v = rcIn(v0); if (!v) return '<p class="empty">아직 성적표가 없어요 (서버 값을 기다리는 중일 수 있어요)</p>';
  const td = (x, c) => `<td${c ? ` style="color:${col(c)}"` : ''}>${x}</td>`;
  const cells = r => td(r[1]) + td(r[2]) + td(esc(wr(r[3]))) + td(esc(pc(r[4])), r[4]) + td(esc(won(r[5])), r[5]) + `<td><small>${r[6]}건 · ${esc(wr(r[7]))}<br><span style="color:${col(r[8])}">${esc(won(r[8]))}</span></small></td>`;
  const body = v.r.map(r => {
    const sub = Array.isArray(r[9]) ? r[9] : [], off = r[2] === 0, low = r[2] > 0 && r[2] < RC.low;
    const head = `<tr data-rc="${esc(r[0])}"${off ? ' style="opacity:.45"' : ''}${sub.length ? ' class="rcopen"' : ''}><td><b>${esc(rcName(r[0]))}</b>${sub.length ? ' <small class="muted">▸</small>' : ''}${low ? '<br><small class="muted">표본 적음</small>' : ''}</td>${cells(r)}</tr>`;
    return head + sub.map(s => `<tr class="sub hide" data-rcp="${esc(r[0])}"><td style="white-space:normal;min-width:6.5em"><small>└ ${esc(rcSubName(r[0], s[0]))}</small></td>${cells(s)}</tr>`).join('');
  }).join('');
  return rcSumHtml(v, esc) + `<div class="rcsheet" style="overflow-x:auto"><table class="yltab rctab" style="font-size:12px;white-space:nowrap"><thead><tr><th>루트</th><th>오늘</th><th>7일</th><th>승률</th><th>평균<br><small>비용 뺌</small></th><th>7일<br>합계</th><th>전체<br><small>건·승률·합계</small></th></tr></thead><tbody>${body}</tbody></table></div>`
    + '<p class="note"><small>줄을 누르면 길별로 펼쳐요 · 승률·평균·합계는 7일 · 5건 미만은 표본 적음 · 기록만 (매매 안 바뀜)</small></p>' + rcScalpHtml(v, esc);
}
// ⚡ v228.133 스캘핑 칸 표 (7일)
export function rcScalpHtml(v, esc = s => String(s)) {
  const sc = (v?.sc || []).filter(x => x[6] > 0 || x[3] != null || x[5]); if (!sc.length) return '';
  const nmOf = k => { const [r, s] = String(k).split('.'); return s ? `└ ${rcSubName(r, s)}` : rcName(r); };
  const pct = x => (x == null ? '—' : `${x}%`), sp = x => (x == null ? '—' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(2)}%`);
  const body = sc.map(x => `<tr><td>${esc(nmOf(x[0]))}</td><td>${x[6] ? `${pct(x[1])}<br><small class="muted">${x[6]}번</small>` : '—'}</td><td style="color:${col(-(x[2] || 0))}">${esc(sp(x[2]))}</td><td>${esc(pct(x[3]))}</td><td>${x[4] == null ? '—' : `${x[4]}분`}</td><td style="color:${col(x[5])}">${esc(won(x[5]))}</td></tr>`).join('');
  return `<h4>⚡ 스캘핑 칸 <small>(7일)</small></h4><div style="overflow-x:auto"><table class="yltab rctab" style="font-size:12px;white-space:nowrap"><thead><tr><th>루트</th><th>미체결률</th><th>실제<br>슬리피지</th><th>시간<br>손절</th><th>평균<br>보유</th><th>비용 뺀<br>순익</th></tr></thead><tbody>${body}</tbody></table></div>`
    + '<p class="note"><small>미체결률 = 지정가 시도 중 못 삼 (지금은 🎯 기술 길만 셈) · 슬리피지 = 산 값 ÷ 길이 정한 값 − 1 (− 는 싸게 삼) · 시간 손절 = 시간·제자리 정리</small></p>';
}
// 줄 누르면 작은 줄 펼치기/접기
export function rcWire(el) {
  if (!el || el.dataset.rcw) return; el.dataset.rcw = '1';
  el.addEventListener('click', ev => {
    const tr = ev.target?.closest?.('tr[data-rc]'); if (!tr) return;
    const id = tr.getAttribute('data-rc');
    for (const s of el.querySelectorAll(`tr[data-rcp="${id}"]`)) s.classList.toggle('hide');
  });
}
