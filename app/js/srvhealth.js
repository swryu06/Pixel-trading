// 🩺 v228.69 서버 건강 (서버 페이지 안에서 잴 수 있는 것만 · 서버 프로그램은 안 바꿈)
//  · JS 메모리(performance.memory · 크롬만) · 틱 지연(5초 틱이 늦게 돈 정도) · 긴 작업(longtask) · 저장 공간(%)
//  · 켜진 지 · 오류(최근 1시간 · 오류함) · 빗썸 마지막 정상 응답 · (폰) 서버 기계 메모리는 /srv/status 의 mem 으로
//  · 디스크·CPU 는 /srv/status 에 없어 안 보여 줌 (서버 프로그램을 바꿔야 함)
//  · 기준을 넘으면 텔레그램 (종류마다 30분에 한 번) · 스스로 새로고침은 안 함 (서버 프로그램 recycleOnce 가 메모리 정리를 이미 함)
import { load, save } from './store.js';
import { tgRisk } from './notify.js';
import { lsNote } from './loadshed.js'; // 🪶 v228.276 점검이 밀리면 공부를 미룸

export const SH = Object.freeze({ key: 'srvHl', everyMs: 30e3, tickMs: 5000, keepMin: 10, rateMs: 30 * 60e3, heapMB: 1500, lagS: 30, storePct: 85, errH: 30, bxS: 300, longN: 60, osPct: 90 });
const fin = Number.isFinite;
export const shMode = cfg => (cfg?.srvHealth === 'off' ? 'off' : 'on');

// 재는 곳 (페이지마다 하나 · 시험은 새로 만듦)
export function shMeter({ now = () => Date.now(), t0 = now() } = {}) {
  const m = { t0, ticks: [], long: [], lastTick: 0 };
  m.tick = (t = now()) => { if (m.lastTick) m.ticks.push([t, Math.max(0, t - m.lastTick - SH.tickMs)]); m.lastTick = t; m.cut(t); };
  m.longTask = (ms, t = now()) => { m.long.push([t, +ms || 0]); m.cut(t); };
  m.cut = t => { const lim = t - SH.keepMin * 60e3; while (m.ticks.length && m.ticks[0][0] < lim) m.ticks.shift(); while (m.long.length && m.long[0][0] < lim) m.long.shift(); };
  m.lagS = () => (m.ticks.length ? Math.round(Math.max(...m.ticks.map(x => x[1])) / 100) / 10 : 0); // 최근 10분 가장 늦은 틱 (초)
  return m;
}

// 최근 1시간 ❌ 오류 수: 오류함의 n 은 48시간 누적이라 그대로 더하면 안 됨
//  meter 있음 → 칸(k|s|m)마다 지난번 n 을 기억하고 늘어난 만큼만 1시간 동안 셈 (처음 본 칸은 처음 생긴 a 가 1시간 안일 때만 n 전부)
//  meter 없음 → 처음 생긴 a 가 1시간 안인 칸만
export function shErrH(errs, m, now = Date.now()) {
  const lim = now - 3600e3, es = (errs || []).filter(x => x && x.k === 'e');
  const nOf = x => Math.max(1, Math.round(+x.n || 1)), aOf = x => +x.a || +x.b || 0;
  if (!m) return es.filter(x => aOf(x) > lim).reduce((a, x) => a + nOf(x), 0);
  const seen = (m.errSeen ||= new Map()), add = (m.errAdd ||= []);
  for (const x of es) {
    const k = `${x.k}|${x.s}|${x.m}`, n = nOf(x), was = seen.get(k);
    const d = was == null ? (aOf(x) > lim ? n : 0) : n >= was ? n - was : (aOf(x) > lim ? n : 0); // 줄었으면 지워졌다 새로 생긴 것
    seen.set(k, n);
    if (d > 0) add.push([now, d]);
  }
  while (add.length && add[0][0] <= lim) add.shift();
  if (seen.size > 500) { const keep = new Set(es.map(x => `${x.k}|${x.s}|${x.m}`)); for (const k of [...seen.keys()]) if (!keep.has(k)) seen.delete(k); }
  return add.reduce((a, x) => a + x[1], 0);
}
// 지금 숫자 (모르는 것은 null)
//  o: { meter, mem: performance.memory, usage: S.storeUsage(), errs: ebList(), bxOk: 빗썸 마지막 정상 시각, running }
export function shSample(o = {}, now = Date.now()) {
  const m = o.meter, pm = o.mem;
  const heap = pm && fin(+pm.usedJSHeapSize) && +pm.usedJSHeapSize > 0 ? Math.round(+pm.usedJSHeapSize / 1048576) : null;
  const u = o.usage || null, est = u?.big?.est;
  const idb = est && +est.quota > 0 ? Math.round(+est.usage / +est.quota * 100) : null;
  const ls = u && fin(+u.pct) ? Math.round(+u.pct) : null;
  const store = ls == null && idb == null ? null : Math.max(ls ?? 0, idb ?? 0);
  const errH = Array.isArray(o.errs) ? shErrH(o.errs, m, now) : null;
  const bx = +o.bxOk > 0 ? Math.max(0, Math.round((now - +o.bxOk) / 1e3)) : null;
  return { at: now, heap, lag: m ? m.lagS() : null, long: m ? m.long.length : null, store, upH: m ? Math.round((now - m.t0) / 3600e3 * 10) / 10 : null, errH, bx, run: o.running ? 1 : 0 };
}
// 기준 넘은 종류 → [{k, t}]
export function shAlerts(s) {
  const a = [];
  if (!s) return a;
  if (s.heap != null && s.heap >= SH.heapMB) a.push({ k: 'heap', t: `앱 메모리 ${s.heap} MB (기준 ${SH.heapMB} MB)` });
  if (s.run && s.lag != null && s.lag >= SH.lagS) a.push({ k: 'lag', t: `틱이 ${s.lag}초 늦게 돎 (손절 확인이 늦어질 수 있음)` });
  if (s.store != null && s.store >= SH.storePct) a.push({ k: 'store', t: `저장 공간 ${s.store}% 참` });
  if (s.errH != null && s.errH >= SH.errH) a.push({ k: 'err', t: `최근 1시간 오류 ${s.errH}번` });
  if (s.run && s.bx != null && s.bx >= SH.bxS) a.push({ k: 'bx', t: `빗썸 정상 응답이 ${Math.round(s.bx / 60)}분째 없음` });
  if (s.long != null && s.long >= SH.longN) a.push({ k: 'long', t: `10분 동안 긴 작업 ${s.long}번 (화면·틱이 멈칫)` });
  return a;
}
// 종류마다 30분에 한 번만 (said: {k: 보낸 시각}) → 보낼 것
export function shGate(alerts, said = {}, now = Date.now()) {
  const go = [];
  for (const x of alerts) if (!(now - (+said[x.k] || 0) < SH.rateMs)) { said[x.k] = now; go.push(x); }
  return go;
}
export function shLoad() { try { const v = load(SH.key, null); if (v && typeof v === 'object') return { said: v.said && typeof v.said === 'object' ? v.said : {}, last: v.last || null }; } catch { /* 새로 */ } return { said: {}, last: null }; }

// 한 번: 재고 · 저장 · 기준 넘으면 텔레그램 (send=false 면 재기만)
export function shStep(o, cfg, now = Date.now(), { send = true, tell = tgRisk } = {}) {
  const s = shSample(o, now), v = shLoad();
  v.last = s;
  const go = shMode(cfg) === 'on' && send ? shGate(shAlerts(s), v.said, now) : [];
  try { save(SH.key, v); } catch { /* 기록만 */ }
  for (const x of go) { try { tell(`🩺 서버 건강: ${x.t}`, `sh:${x.k}:${Math.floor(now / SH.rateMs)}`, cfg); } catch { /* 알림만 */ } }
  return { s, go };
}

// 📋 한 줄용 (작은 숫자만) · os: 폰이 /srv/status 에서 받은 서버 기계 메모리 {rss, total, limit}
export const shIn = x => {
  if (!x || typeof x !== 'object' || !fin(+x.at)) return null;
  const n = v => (v == null || !fin(+v) ? null : +v);
  return { at: +x.at, heap: n(x.heap), lag: n(x.lag), long: n(x.long), store: n(x.store), upH: n(x.upH), errH: n(x.errH), bx: n(x.bx), run: x.run ? 1 : 0 };
};
export function shLine(x, cfg = {}, os = null) {
  const v = shIn(x); if (!v) return '';
  const p = [`메모리 ${v.heap != null ? `${v.heap} MB` : '모름'}`, `틱 지연 ${v.lag ?? 0}초`, `저장 ${v.store != null ? `${v.store}%` : '모름'}`, `켜진 지 ${v.upH != null ? v.upH : '?'}시간`];
  if (v.errH) p.push(`오류 ${v.errH}/시간`);
  if (v.bx != null && v.run) p.push(`빗썸 ${v.bx < 90 ? '정상' : `${Math.round(v.bx / 60)}분째 응답 없음`}`);
  const lim = os && (+os.limit || +os.total);
  if (os && +os.rss > 0) p.push(`서버 기계 ${Math.round(+os.rss)}${lim > 0 ? `/${Math.round(lim)}` : ''} MB`);
  const bad = shAlerts(v).length;
  return `🩺 서버: ${p.join(' · ')}${bad ? ' · ⚠' : ''}${shMode(cfg) === 'off' ? ' · 알림 꺼짐' : ''}`;
}
export function shHtml(x, cfg = {}, os = null, esc = s => String(s)) { try { const t = shLine(x, cfg, os); return t ? `<p class="note">${esc(t)}</p>` : ''; } catch { return ''; } }

// 설치: 틱 고리(늦음 재기) · 긴 작업 · 30초마다 재기 (알림은 send() 가 참일 때만: 서버 페이지 · 서버 없는 폰)
export function shInstall(eng, { get = () => ({}), send = () => true, perf = globalThis.performance, PO = globalThis.PerformanceObserver, setI = setInterval } = {}) {
  if (!eng || eng.__shOn) return null;
  eng.__shOn = true;
  const meter = shMeter({ t0: Math.round(+perf?.timeOrigin || Date.now()) });
  const t0 = eng.tick;
  if (typeof t0 === 'function') eng.tick = function (...a) { try { meter.tick(); if (send() && eng.timer) lsNote(meter.ticks.at(-1)?.[1] || 0); } catch { /* 재기만 */ } return t0.apply(this, a); };
  try { if (typeof PO === 'function' && (PO.supportedEntryTypes || []).includes('longtask')) new PO(l => { for (const e of l.getEntries()) meter.longTask(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch { /* 없는 브라우저 */ }
  setI(() => {
    try { if (!eng.timer) meter.lastTick = 0; shStep({ meter, mem: perf?.memory, running: !!eng.timer, ...get() }, eng.cfg, Date.now(), { send: !!send() && !eng.roOn }); } catch { /* 다음 번 */ }
  }, SH.everyMs);
  return meter;
}
export const shSum = () => { try { return shIn(shLoad().last); } catch { return null; } };
