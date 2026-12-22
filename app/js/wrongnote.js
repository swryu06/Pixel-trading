// 📕 v189 틀린 수정 오답노트 (AI 0원 · 코드 기록)
//  🔬 부검 방지 규칙 · 📚 승우 복기 수칙이 "적용됐다가 다시 시험해 보니 안 맞아서" 내려갈 때마다 한 줄:
//   무엇을(규칙·수칙) · 언제 켜고 언제 내렸나 · 왜 내렸나 숫자로 (막은 수익 거래 몇 건·합계 · 거래당 차이 켤 때 vs 지금 · 거래 수) · 겨냥했던 원인
//  같은 규칙(같은 id = 같은 숫자)은 내린 뒤 30일 동안 다시 시험·적용 안 함 (틀린 수정을 또 하지 않게) · 최근 200줄 (큰 저장소)
//  자리싸움으로 밀려난 규칙(아직 통과)은 '틀린 수정'이 아니라 안 적음
import { load, save } from './store.js';

export const WRONG = { key: 'wrongNote', keep: 200, coolDays: 30, show: 12 };
const DAY = 86400e3;
const fin = Number.isFinite;
export const wrongNotes = () => { const a = load(WRONG.key, []); return Array.isArray(a) ? a : []; };

// 한 줄 남김 (맨 앞이 최신). e: { k(쉼 열쇠), src: aut|rv, id, ko, c, on, off, n, ... } → 남긴 줄 (같은 열쇠·같은 내린 시각이면 다시 안 남김)
export function addWrong(e, now = Date.now(), list = wrongNotes()) {
  if (!e?.k) return null;
  const off = fin(e.off) ? e.off : now;
  if (list.some(x => x.k === e.k && x.off === off)) return null;
  const x = { ...e, off, until: off + WRONG.coolDays * DAY };
  save(WRONG.key, [x, ...list].slice(0, WRONG.keep));
  return x;
}
// 쉬는 중이면 끝나는 시각 (ms) · 아니면 0
export function coolUntil(k, now = Date.now(), list = wrongNotes()) {
  let u = 0;
  for (const x of list) if (x.k === k && x.until > now && x.until > u) u = x.until;
  return u;
}
// 출처(src: aut | rv)별 쉬는 규칙 { id: 끝나는 시각 } (aut 는 규칙 id · rv 는 '직원|근거 줄')
export function coolMap(src, now = Date.now(), list = wrongNotes()) {
  const out = {}, pre = src + ':';
  for (const x of list) if (String(x.k).startsWith(pre) && x.until > now) { const id = x.k.slice(pre.length); out[id] = Math.max(out[id] || 0, x.until); }
  return out;
}
const sg = v => (fin(v) ? (v > 0 ? '+' : '') + v : '—');
const day = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '—');
// 한 줄 글 (카드)
export function wrongText(x) {
  const nums = x.src === 'aut'
    ? `거래 ${x.n ?? '—'}건 · 막은 수익 거래 ${x.missed ?? 0}건${fin(x.missSum) ? ` (합계 +${x.missSum}%)` : ''} · 거래당 ${sg(x.g0)}%p → ${sg(x.g1)}%p`
    : `근거 줄 ${x.n ?? '—'}건 · 차이 ${sg(x.g0)}%p → ${sg(x.g1)}%p${fin(x.t) ? ` · t ${x.t}` : ''}`;
  return `${nums}${x.yrN ? ` · 📈 1년 시험 ${x.yrN}번 거래당 ${sg(x.yrG)}%p (막은 수익 합계 +${x.yrW ?? 0}% vs 막은 손실 합계 ${x.yrL ?? 0}%)` : ''}`;
}
// 기록 탭 카드 (접힌 카드 · 최신 먼저 · 최근 WRONG.show 줄)
export function wrongCard(now = Date.now(), list = wrongNotes(), esc = s => String(s ?? '')) {
  if (!list.length) return '<p class="empty">아직 틀린 수정이 없어요. 적용한 부검 규칙·복기 수칙이 다시 시험에서 떨어져 내려가면 여기에 숫자와 함께 남고, 같은 규칙은 30일 동안 다시 안 켜요.</p>';
  const cool = list.filter(x => x.until > now).length;
  return `<p class="note">${list.length}줄 · 쉬는 규칙 ${cool}개 (내린 뒤 ${WRONG.coolDays}일 동안 다시 시험·적용 안 함)</p>`
    + list.slice(0, WRONG.show).map(x => `<div class="row"><span>${x.src === 'aut' ? '🔬' : '📚'} ${esc(x.ko || x.id)}</span><small>${esc(x.c ? `겨냥: ${x.c} · ` : '')}켬 ${day(x.on)} → 내림 ${day(x.off)}<br>${esc(x.why || '')}<br>${esc(wrongText(x))}<br><span class="muted">${x.until > now ? `⏳ ${day(x.until)}까지 다시 안 켬` : '쉼 끝 (다시 시험 가능)'}</span></small></div>`).join('')
    + (list.length > WRONG.show ? `<p class="note">… 예전 ${list.length - WRONG.show}줄은 저장만 (최근 ${WRONG.keep}줄)</p>` : '');
}
