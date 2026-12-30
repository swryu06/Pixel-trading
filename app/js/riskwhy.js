// 🧱 v228.208 리스크팀이 막은 이유 + 두 가지 연습 비교 (대표님 승인 · 기록만 — 매수·크기를 하나도 안 바꿈 · AI 0원)
//  ① 막은 이유: 회의에서 리스크팀(서진 결론 · 코드 바닥)이 막은 후보마다 누가 무슨 이유로 막았는지 최근 것부터
//  ② 3.5점↑ 조건부 통과 연습: 막은 이유가 타이밍 위험뿐이면 '통과했을 것' 표시 → 점수판의 '규칙대로 팔았으면'(xr · 비용 뺌)으로 채점
//     큰 악재·유의 공지·얇은 호가·거래대금 없음·BTC 급락·숫자 충돌·손익 비율 안 맞음은 연습에서도 막음
//  ③ 새 점수 연습: 거꾸로 맞던 차트 점수·하준 점수를 뺀 합계가 기준을 넘는 후보 vs 지금 합계 (v228.207 이 적는 직원 몫 apc 사용)
import { load, save } from './store.js';
import { RE } from './riskease.js';
import { apRows } from './labap.js';

const fin = Number.isFinite, H = 3600e3;
export const RW = Object.freeze({ key: 'riskWhyF', keep: 150, hi: 3.5, need: 30, show: 5, matchMs: 2 * 60e3, sameMs: H, drop: Object.freeze(['TARO', 'TAPE']) });
const WHO = ['AGGR', 'NEUT', 'CONS'], NAME = { AGGR: '태오', NEUT: '서진', CONS: '민호' };
const KO = { sell_pressure: '체결 매도 쏠림', chasing_top: '꼭대기 추격', resistance: '바로 위 저항', downtrend: '하락 추세', notice: '유의·종료 공지', thin_book: '호가 얇음', no_volume: '거래대금 없음', btc_drop: 'BTC 급락', data_conflict: '숫자 안 맞음', market_weak: '시장 약함', bad_rr: '손익 비율 안 맞음' };
export const rwRows = () => { try { const a = load(RW.key, []); return Array.isArray(a) ? a.filter(r => r && r.at > 0 && r.m) : []; } catch { return []; } };
const soft = c => Array.isArray(c) && c.length > 0 && c.every(x => RE.soft.includes(x));
const noOf = (v, floor) => WHO.filter(k => (floor ? v?.[k]?.approve === false : true));
// 3.5점↑ 이고 막은 이유가 전부 타이밍 위험인가
export function rwSoft(views, score) {
  const hk = views?.hk; if (!hk || hk.hard || !(fin(score) && Math.round(score * 100) / 100 >= RW.hi) || !(hk.verdict === 'reject' || hk.floor)) return false;
  if (hk.verdict === 'reject' && !(hk.rejects?.length && hk.rejects.every(k => soft(views[k]?.risk_codes)))) return false;
  if (hk.floor) { const cv = hk.codeFloor; if (!cv || cv.NEUT?.rrNo === 'hard') return false; const no = noOf(cv, true); if (no.length < 2 || !no.every(k => soft(cv[k].risk_codes))) return false; }
  return true;
}
// 회의가 막을 때 한 번 (agents.js) · 오류가 나도 회의는 그대로
export function rwNote({ views, pick, score, hv = false, need = null }, now = Date.now()) {
  try {
    const hk = views?.hk; if (!hk || !pick?.market) return null;
    const src = hk.floor && hk.codeFloor ? hk.codeFloor : views, who = hk.floor ? noOf(src, true) : hk.rejects || [];
    const by = who.map(k => [k, (src[k]?.risk_codes || []).slice(0, 4), String(src[k]?.view || src[k]?.key_risk || '').slice(0, 90)]);
    const r = { at: now, m: pick.market, n: String(pick.name || pick.market.slice(4)).slice(0, 20), s: fin(score) ? Math.round(score * 100) / 100 : null, ...(fin(need) ? { nd: need } : {}), f: hk.floor ? 1 : 0, by, ...(hk.floor && src.NEUT?.rrNo === 'hard' ? { rr: 1 } : {}), ...(!hv && rwSoft(views, score) ? { c: 1 } : {}) };
    save(RW.key, [...rwRows(), r].slice(-RW.keep)); return r;
  } catch { return null; }
}
const sum = xs => { const n = xs.length; return { n, w: xs.filter(x => x > 0).length, m: n ? xs.reduce((a, x) => a + x, 0) / n : 0 }; };
const once = rows => { const last = new Map(); return rows.filter(r => { const a = last.get(r.m); if (a != null && r.t - a < RW.sameMs) return false; last.set(r.m, r.t); return true; }); };
// ② 채점: 같은 코인 · 막은 때 앞뒤 가장 가까운 점수판 줄 (회의 줄은 회의 끝에 적힘 → 뒤 10분까지)
export function rwScore(rows, preds) {
  const T = (preds || []).filter(p => p?.src === 'TEAM' && fin(p.xr)).map(p => ({ t: Date.parse(p.at), m: p.market, xr: p.xr })), hit = [], miss = [];
  for (const r of rows) { const p = T.filter(x => x.m === r.m && x.t >= r.at - RW.matchMs && x.t <= r.at + 10 * 60e3).sort((a, b) => Math.abs(a.t - r.at) - Math.abs(b.t - r.at))[0]; if (p) (r.c ? hit : miss).push({ t: r.at, m: r.m, v: p.xr }); }
  return { pass: sum(once(hit).map(x => x.v)), block: sum(once(miss).map(x => x.v)) };
}
// ③ 지금 합계 vs 차트·하준 뺀 합계 (같은 줄 · 같은 기준 · 직원 몫이 적힌 줄만)
export function rwAlt(preds, cfg) {
  const A = apRows(preds, 'TARO', cfg), B = apRows(preds, 'TAPE', cfg), now = [], alt = [];
  A.forEach((a, i) => { const b = B[i]; if (a.d >= -1e-9) now.push(a); if (a.d - a.c * a.used - b.c * b.used >= -1e-9) alt.push(a); });
  return { rows: A.length, now: sum(once(now).map(x => x.net)), alt: sum(once(alt).map(x => x.net)) };
}
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`, cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const hm = t => new Date(t + 9 * H).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
export function rwCard(preds, cfg, esc = s => String(s), rows = rwRows()) {
  const L = rows.slice(-RW.show).reverse().map(r => `<p class="note"><b>${esc(r.n)}</b> ${r.s == null ? '' : `${r.s > 0 ? '+' : ''}${r.s}점`} · ${hm(r.at)} · ${r.f ? '🧱 코드 바닥' : '🛡 서진 기각'}${r.rr ? ' (손익 비율 안 맞음)' : ''}${r.c ? ' · 🧪 연습에선 통과' : ''}<br>${(r.by || []).map(([k, c, v]) => `${NAME[k] || esc(k)}: ${esc((c || []).map(x => KO[x] || x).join(' · ') || v || '이유 없음')}`).join('<br>')}</p>`).join('');
  const s = rwScore(rows, preds), a = rwAlt(preds, cfg), row = (ko, o) => `<tr><td>${ko}</td><td>${o.n}/${RW.need}번</td><td>${o.n ? `${Math.round(o.w / o.n * 100)}%` : '—'}</td><td class="${cl(o.m)}">${o.n ? pc(o.m) : '—'}</td></tr>`, head = t => `<tr><th>${t}</th><th>횟수</th><th>승률</th><th>평균</th></tr>`;
  return (L || '<p class="note">아직 막힌 후보가 없어요. 다음 회의부터 적어요.</p>')
    + `<table class="sb">${head('막힌 걸 샀다면')}${row(`${RW.hi}점↑ · 타이밍 이유뿐`, s.pass)}${row('나머지 막힌 후보', s.block)}</table>`
    + `<table class="sb">${head('점수 겨루기')}${row('지금 점수', a.now)}${row('차트·하준 뺀 점수', a.alt)}</table>`
    + `<p class="note">연습 기록이라 매수는 그대로예요. 규칙대로 팔았다고 치고 비용을 뺀 값이에요. ${RW.need}번씩 모이기 전에는 결론을 내지 않아요.</p>`;
}
