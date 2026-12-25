// 🧯 오류 기록 (v170) — 생각은 munder-difflin(HarnessMD/munder-difflin, MIT)의 "오류를 숨기지 말고 남긴다"에서 옮김. 코드는 새로 씀
//  · 앱이 못 잡고 지나간 오류(window 'error' · 'unhandledrejection')만 최근 50개 남김 (앱이 잡아서 처리한 오류는 아님)
//  · 글은 redact(등록된 키·비밀번호) + scrubKeys(키처럼 생긴 긴 값·key=…) 를 거쳐 짧게 → 키·전달 서버 비밀번호는 절대 안 남음
//  · 같은 오류가 1분 안에 또 오면 한 줄에 횟수만 더함 (폰 저장을 자주 안 함)
//  · 🧑‍💼 수빈(실장 보고)에게는 날짜별 개수만 (글 내용은 AI 에 절대 안 보냄)
import * as S from './store.js';
import { redact, scrubKeys } from './redact.js';

export const ERRLOG = Object.freeze({ max: 50, softMax: 10, sameMs: 60e3, len: 160, days: 14, saveGapMs: 5e3 });
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const clean = (t, n = ERRLOG.len) => scrubKeys(redact(String(t ?? ''))).replace(/\s+/g, ' ').trim().slice(0, n);
// 파일 위치는 앱 안 경로만 (주소의 서버 이름·쿼리는 뺌)
const placeOf = w => clean(String(w || '').replace(/[a-z][a-z0-9+.-]*:\/\/[^/\s)]+/gi, '').replace(/\?[^:)\s]*/g, ''), 60); // 스택 줄 안의 주소(호스트·?뒤)도 모두 지움
let lastSave = 0, buf = null, dbuf = null; // 메모리 사본 (같은 오류가 몰려 저장을 건너뛰어도 횟수는 안 잃음)

export const errLog = () => { if (!buf) { const l = S.load('errlog', []); buf = Array.isArray(l) ? l : []; } return buf; };
export const errDays = () => { if (!dbuf) { const d = S.load('errdays', {}); dbuf = d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } return dbuf; };
// 🔧 v226.15 kind 'net'(실시간 시세 끊김·다시 연결) · 'warn'(튄 체결 등 앱이 처리한 경고)은 그대로 남기되 숨은 오류 개수(날짜별·수빈 보고·카드)에는 안 셈
export const ERR_SOFT = new Set(['net', 'warn']);
export const errHard = x => !ERR_SOFT.has(x?.k);
// 🧯 v228.18 서버 오류함(errbox.js)도 같은 오류를 받음 (main.js 가 붙임 · 실패해도 여기 기록은 그대로)
let tap = null;
export const errTap = fn => { tap = typeof fn === 'function' ? fn : null; };
export function errAdd(kind, msg, where = '', now = Date.now()) {
  if (tap) { try { tap(kind, msg, where, now); } catch { /* 오류함만 */ } }
  const m = clean(msg) || '(내용 없음)', w = placeOf(where), list = errLog(), last = list.at(-1);
  const days = errDays(), d = kstDay(now), k = kind === 'promise' ? 'promise' : ERR_SOFT.has(kind) ? kind : 'error';
  if (!ERR_SOFT.has(k)) days[d] = (days[d] || 0) + 1;
  for (const k of Object.keys(days).sort().slice(0, Math.max(0, Object.keys(days).length - ERRLOG.days))) delete days[k];
  const same = last && last.m === m && last.w === w && now - last.at < ERRLOG.sameMs;
  if (same) { last.n = (last.n || 1) + 1; last.at = now; } else list.push({ at: now, k, m, w, n: 1 });
  if (same && now - lastSave < ERRLOG.saveGapMs) return list.at(-1); // 같은 오류가 몰리면 5초에 한 번만 저장
  lastSave = now;
  let soft = list.filter(x => !errHard(x)).length; // 🔧 v226.15b 다시 연결·경고는 따로 10개까지만 (오래된 것부터 지움) → 진짜 오류 칸을 밀어내지 않음
  for (let i = 0; i < list.length && soft > ERRLOG.softMax;) if (!errHard(list[i])) { list.splice(i, 1); soft--; } else i++;
  if (list.length > ERRLOG.max) list.splice(0, list.length - ERRLOG.max);
  S.save('errlog', list); S.save('errdays', days);
  return list.at(-1);
}
// 🧑‍💼 수빈용: 최근 n일 날짜별 개수만 { 'YYYY-MM-DD': 개수 }
export function errCounts(today, n = 7) {
  const from = new Date(Date.parse(today + 'T00:00:00Z') - (n - 1) * 86400e3).toISOString().slice(0, 10);
  return Object.fromEntries(Object.entries(errDays()).filter(([k]) => k >= from && k <= today).sort());
}
export function errClear() { buf = []; dbuf = {}; lastSave = 0; S.save('errlog', buf); S.save('errdays', dbuf); }
// 창에 붙임 (main.js 시작 때 한 번) · 오류 기록이 또 오류를 내도 앱은 그대로
export function installErrLog(win = globalThis) {
  if (!win?.addEventListener || win.__ptErrLog) return false;
  win.__ptErrLog = true;
  win.addEventListener('error', e => { try { errAdd('error', e?.message || e?.error?.message, e?.filename ? `${e.filename}:${e.lineno || ''}` : ''); } catch { /* 기록 실패는 무시 */ } });
  win.addEventListener('unhandledrejection', e => { try { const r = e?.reason; errAdd('promise', r?.message ?? r, String(r?.stack || '').split('\n').find(l => /\.m?js/.test(l)) || ''); } catch { /* 무시 */ } });
  return true;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
// 작은 카드 (최근 10개 · 날짜별 개수)
export function errCardHtml(today = kstDay(Date.now())) {
  const all = errLog(), list = all.filter(errHard), soft = all.filter(x => !errHard(x)).reduce((t, x) => t + (x.n || 1), 0), days = errCounts(today, 7), tot = Object.values(days).reduce((a, b) => a + b, 0);
  const sn = soft ? `<p class="note">참고: 실시간 시세 다시 연결·경고 ${soft}번 (앱이 처리함 · 오류 개수에 안 셈)</p>` : '';
  if (!list.length) return '<p class="empty">✓ 최근 숨은 오류 없음</p>' + sn;
  return sn + `<p class="note">최근 7일 ${tot}번${Object.keys(days).length ? ` (${Object.entries(days).map(([d, n]) => `${d.slice(5)} ${n}`).join(' · ')})` : ''} · 앱이 못 잡고 지나간 오류만 · 키·비밀번호는 지우고 남김</p>`
    + `<table class="sb"><tr><th>시각</th><th>내용</th></tr>${list.slice(-10).reverse().map(x => `<tr><td>${hm(x.at)}${x.n > 1 ? ` ×${x.n}` : ''}</td><td>${esc(x.m)}${x.w ? `<br><small class="muted">${esc(x.w)}</small>` : ''}</td></tr>`).join('')}</table>`
    + '<p class="note">계속 늘면 이 카드를 캡처해서 보여 주세요. 매매는 이 기록과 상관없이 그대로 돌아요.</p>';
}
