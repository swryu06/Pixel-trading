// 📅 v175 큰 경제 일정 쉬기 (코드 · AI 0원 · 규칙 · ⚙ macroOn 기본 켬)
//  미국 큰 발표(FOMC 금리 결정 · CPI 물가) 30분 전 ~ 60분 뒤에는 새 매수만 쉼 (보유 · 손절 · 매도 · 알림은 그대로)
//  쉬는 동안 15분에 한 번, 회의라면 올라갔을 1등 후보를 '샀다면' 👻 유령으로 기록 (AI 0원 · 시세만) → 같은 매도 규칙으로 채점 → 카드에서 쉼이 돈이 됐는지 봄
//  기본 일정 (한국 시간): 공식 발표 일정을 확인한 것만 넣음 (README 참고 · 확인 못 한 날은 안 넣음). ⚙에서 한 줄에 하나 'YYYY-MM-DD HH:MM 이름'으로 고칠 수 있음
import { load } from './store.js';
import { addGhost, ghosts } from './autopsy.js';

const fin = Number.isFinite;
export const MACRO = { before: 30, after: 60, ghostEveryMin: 15, key: 'macroGhost' };
// FOMC: 미국 동부 오후 2시 발표 (둘째 날) → 한국 다음 날 새벽 3시(서머타임) · 4시(그 외). 10월 26~27일은 정책 결정 없는 회의라 뺌. 모든 날은 연준이 '잠정'이라고 함.
// CPI: 미국 동부 오전 8시 30분 → 한국 밤 9시 30분(서머타임) · 10시 30분(그 외). 12월 10일(11월 CPI)은 BLS 2027 일정에서 확인.
// 12월 FOMC는 연준이 11/16~17로 옮김 (11/18 새벽 4시에 들어 있음)
export const MACRO_2027 = [
  '2027-01-13 22:30 CPI', '2027-01-28 04:00 FOMC',
  '2027-02-11 22:30 CPI',
  '2027-03-10 22:30 CPI', '2027-03-18 03:00 FOMC',
  '2027-04-13 21:30 CPI', '2027-04-29 03:00 FOMC',
  '2027-05-12 21:30 CPI',
  '2027-06-10 21:30 CPI', '2027-06-10 03:00 FOMC',
  '2027-07-14 21:30 CPI', '2027-07-29 03:00 FOMC',
  '2027-08-11 21:30 CPI',
  '2027-09-14 21:30 CPI', '2027-09-16 03:00 FOMC',
  '2027-10-14 21:30 CPI',
  '2027-11-10 22:30 CPI', '2027-11-18 04:00 FOMC',
  '2027-12-10 22:30 CPI',
].join('\n');
// 글 → [{ at(ms), name, src }] (틀린 줄은 건너뜀 · 시각 순)
export function parseMacro(text) {
  const out = [];
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})\s+(.{1,30})$/);
    if (!m) continue;
    const [, d, h, mi, name] = m;
    if (+h > 23 || +mi > 59) continue;
    const at = Date.parse(`${d}T${String(h).padStart(2, '0')}:${mi}:00+09:00`);
    if (fin(at)) out.push({ at, name: name.trim(), src: `${d} ${String(h).padStart(2, '0')}:${mi}` });
  }
  return out.sort((a, b) => a.at - b.at);
}
export const macroOn = cfg => cfg?.macroOn !== false;
export const macroList = cfg => parseMacro(typeof cfg?.macroList === 'string' && cfg.macroList.trim() ? cfg.macroList : MACRO_2027);
// 지금 쉬는 창 안의 일정 (없으면 null)
export function macroNow(cfg, now = Date.now(), list = macroList(cfg)) {
  if (!macroOn(cfg)) return null;
  return list.find(e => now >= e.at - MACRO.before * 60e3 && now < e.at + MACRO.after * 60e3) || null;
}
export const macroNext = (cfg, now = Date.now(), list = macroList(cfg)) => list.find(e => e.at + MACRO.after * 60e3 > now) || null;
// 일정이 곧 끝남 (남은 일정이 없거나 마지막 일정이 30일 안) → ⚙ · 📸 경고 '일정 업데이트 필요' ('' 이면 괜찮음)
export function macroStale(cfg, now = Date.now(), list = macroList(cfg)) {
  if (!macroOn(cfg)) return '';
  const last = list.at(-1);
  if (!last || last.at + MACRO.after * 60e3 <= now) return '⚠ 남은 일정 없음: 일정 업데이트 필요';
  return last.at - now < 30 * 86400e3 ? `⚠ 일정이 ${last.src}에 끝나요: 일정 업데이트 필요` : '';
}
export const macroWhy = e => `📅 ${e.name} 발표 전후 새 매수 쉼 (${e.src} · ${MACRO.before}분 전 ~ ${MACRO.after}분 뒤)`;
export const macroChip = e => `📅 ${e.name} 발표 전후 새 매수 쉼`;
// 👻 '샀다면' (엔진 ghostOf 결과 g) · 같은 코인·같은 일정은 30분에 한 번 (addGhost)
export const macroGhost = (g, e, now = Date.now()) => (g && e ? addGhost({ ...g, kind: 'macro', type: e.name, ev: e.src }, now, MACRO.key) : null);
// 카드·📸: 채점된 유령 [{ pct }] 요약
export function macroStats(gs = ghosts(MACRO.key)) {
  const sc = (gs || []).filter(g => fin(g.pct));
  const by = {};
  for (const g of sc) { const k = g.type || '?'; (by[k] ||= []).push(g.pct); }
  const avg = a => (a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2) : null);
  return { n: (gs || []).length, scored: sc.length, avg: avg(sc.map(g => g.pct)), win: sc.length ? Math.round(sc.filter(g => g.pct > 0).length / sc.length * 100) : null, by: Object.fromEntries(Object.entries(by).map(([k, a]) => [k, { n: a.length, avg: avg(a) }])) };
}
export const macroGhosts = () => { try { return load(MACRO.key, []); } catch { return []; } };
