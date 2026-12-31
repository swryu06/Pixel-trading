// 📊 새 숫자 상태 (📸 한 장 요약 · 📋 직무표 · 기록 탭 카드 · 읽기만 · AI 0원 · 매매는 안 바뀜)
//  매물대·MFI·OBV (민재 · 회의 때 받은 5분봉) · 헌재 5분 선물 (바이낸스 선물) · 시총·유통량 (영민 · CoinGecko 6시간 캐시)
//  숫자는 🧮 숫자표(CATALOG · 기록만 rec)에 들어가 🧮 숫자 재검사가 바로 봄 · 🔍 감사관 다인은 🧮 규칙을 새로 맞춘 뒤부터 (고정 규칙)
//  · 🗣 숫자 토론(실전 회의 판정)엔 안 넣음: 증명 전 숫자가 매수를 바꾸지 않게
import { preds } from './journal.js';
import { CAT } from './numbers.js';
import { d5Info } from './bithumb.js';
import { mcapStatus, MCAP } from './mcap.js';

export const NEW = Object.freeze({ vp: Object.freeze(['vpUp', 'vpGap', 'mfi', 'obvS']), fut: Object.freeze(['oi5', 'oi30', 'tk5', 'ls5']), cap: Object.freeze(['mcapB', 'floatPct', 'fdvX']) });
export const NEW_KO = Object.freeze({ vp: '매물대·MFI·OBV', fut: '선물 5분', cap: '시총' });
const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ago = (ms, now = Date.now()) => {
  if (!fin(ms) || ms <= 0) return '—';
  const m = Math.max(0, Math.round((now - ms) / 60e3));
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 48 * 60 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`;
};
// 가장 최근 회의 점수판 (같은 시각의 TEAM 줄)
export function lastBoard(list = preds()) {
  const out = []; let at = null;
  for (let i = (list || []).length - 1; i >= 0; i--) {
    const p = list[i]; if (p?.src !== 'TEAM') continue;
    if (at == null) at = p.at; else if (p.at !== at) break;
    out.push(p);
  }
  return out.reverse();
}
// 점수판 줄들에서 이 묶음 숫자가 채워진 칸 수 { have, all }
export function filled(rows, grp) {
  const ks = NEW[grp] || [], all = (rows || []).length * ks.length;
  let have = 0;
  for (const p of rows || []) for (const k of ks) { const rk = CAT[k]?.rk; if (rk && fin(+p?.rk?.[rk]) && p.rk[rk] !== null) have++; }
  return { have, all };
}
const offOf = (grp, c) => (grp === 'fut' && c?.fut5 === false) || (grp === 'cap' && c?.mcap === false);
// 받기 상태 한 줄: 선물 5분 · 시총 (매물대는 받은 봉으로 계산이라 없음)
export function fetchLine(grp, c, now = Date.now()) {
  if (offOf(grp, c)) return '⚙ 끔';
  if (grp === 'fut') {
    const failLast = d5Info.fail && (!d5Info.ok || d5Info.fail > d5Info.ok);
    return d5Info.ok ? `받음 ${ago(d5Info.ok, now)}${failLast ? ' · 마지막은 못 받음' : ''}` : d5Info.fail ? '못 받음' : '아직 안 받음';
  }
  if (grp === 'cap') {
    const s = mcapStatus(now);
    if (!s.at) return s.fail ? '못 받음' : '아직 안 받음';
    return `코인 ${s.n}개 · ${ago(s.at, now)}${s.fail ? ' · 마지막은 못 받음' : ''}`;
  }
  return '받은 5분봉으로 계산';
}
// 📋 직무표 장치: [상태, 숫자]
export function newNumsDev(grp, c = {}, list = preds(), now = Date.now()) {
  if (offOf(grp, c)) return ['⚙ 끔', ''];
  const rows = lastBoard(list), f = filled(rows, grp), fl = fetchLine(grp, c, now);
  const bad = grp !== 'vp' && /^못 받음/.test(fl);
  return [bad ? '못 받음' : '기록만', `${rows.length ? `최근 점수판 ${f.have}/${f.all}칸` : '점수판 기록 전'}${grp !== 'vp' ? ` · ${fl}` : ''}`];
}
// 📸 한 장 요약 한 줄: [상태, 숫자]
export function newNumsKit(c = {}, list = preds(), now = Date.now()) {
  const rows = lastBoard(list), part = g => (offOf(g, c) ? `${NEW_KO[g]} 끔` : (f => `${NEW_KO[g]} ${f.have}/${f.all}`)(filled(rows, g)));
  const fut = fetchLine('fut', c, now), cap = fetchLine('cap', c, now);
  const st = c.fut5 === false && c.mcap === false ? '⚙ 일부 끔' : '기록만';
  return [st, `${rows.length ? `최근 점수판 ${['vp', 'fut', 'cap'].map(part).join(' · ')}` : '점수판 기록 전'} · 선물 ${fut} · 시총 ${cap}`];
}
// ── 기록 탭 카드 ─────────────────────────────────────────────────────────────
const sg = v => (v > 0 ? '+' : '') + v;
const won = v => (!fin(v) ? '—' : v >= 1e4 ? `${+(v / 1e4).toFixed(1)}조` : `${Math.round(v).toLocaleString()}억`);
const val = (p, k) => { const rk = CAT[k]?.rk, v = rk ? p?.rk?.[rk] : null; return fin(+v) && v !== null ? +v : null; };
const show = (p, k, f) => { const v = val(p, k); return v == null ? '—' : f(v); };
export function newNumsCard(c = {}, list = preds(), now = Date.now()) {
  const rows = lastBoard(list);
  const head = `<p><b>받기</b> · 매물대·MFI·OBV: 회의 때 받은 5분봉으로 계산 (요청 0)<br>📊 헌재 5분 선물: ${esc(fetchLine('fut', c, now))}${d5Info.fail && d5Info.last && /못 받음/.test(fetchLine('fut', c, now)) ? ` <small class="muted">(${esc(d5Info.last)})</small>` : ''}<br>📊 시총·유통량 (영민 · ${MCAP.everyMs / 3600e3}시간마다): ${esc(fetchLine('cap', c, now))}${(s => (s.amb ? ` <small class="muted">· 기호 겹침 ${s.amb}개 (영문 이름 같은 것 → 없으면 시총 큰 것)</small>` : '') + (s.fail ? ` <small class="muted">(${esc(s.fail.why)})</small>` : ''))(mcapStatus(now))}</p>`;
  const body = rows.length ? `<h3>최근 점수판 (${esc(String(rows[0].at || '').slice(5, 16).replace('T', ' '))} UTC)</h3>` + rows.map(p => `<div class="row"><span>${esc(p.name || p.market)}</span><small>`
    + `위쪽 매물대 ${show(p, 'vpUp', v => `${v}%`)} · 덩어리까지 ${show(p, 'vpGap', v => `+${v}%`)} · MFI ${show(p, 'mfi', v => v)} · OBV ${show(p, 'obvS', sg)}<br>`
    + `선물 OI 5분 ${show(p, 'oi5', v => `${sg(v)}%`)} · 30분 ${show(p, 'oi30', v => `${sg(v)}%`)} · 매수÷매도 ${show(p, 'tk5', v => v)} · 롱숏 ${show(p, 'ls5', v => v)}<br>`
    + `시총 ${show(p, 'mcapB', won)} · 유통 ${show(p, 'floatPct', v => `${v}%`)} · 완전 희석 ${show(p, 'fdvX', v => `${v}배`)}</small></div>`).join('')
    : '<p class="empty">아직 점수판 기록이 없어요. 회의가 열리면 후보마다 새 숫자가 같이 남아요.</p>';
  return head + body + `<p class="note">기록만 해요 (매매는 안 바뀜 · AI 0원). 이 숫자들은 🧮 숫자 재검사가 바로 같이 보고, 🔍 감사관 다인은 🧮 규칙을 새로 맞춘 뒤부터 봐요 (고정 규칙 · 자기 증명 관문). 🗣 숫자 토론(회의 판정)엔 안 넣어요. — = 못 받았거나 자료 부족 (막지 않음).</p>`;
}
