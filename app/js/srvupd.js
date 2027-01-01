// 🔄 v228.35 서버 앱 새 버전은 한가할 때만 (폰이 정함 · 서버 프로그램(runner)은 그대로)
//  · 서버가 '새 앱 있음(newVer)' 이고 그 버전이 이 폰 버전과 같을 때만 (폰이 먼저 새 앱)
//  · 서버가 st.bz 로 알려 주는 바쁜 이유: '주문' · '대기'(대기 작전 맞음 처리) · '회의' · '결재' · '' = 한가
//  · 30초마다 봄 → 한가하면 'update' 보냄 (runner 가 새 매수를 잠깐 막고 주문이 끝나길 기다린 뒤 다시 엶)
//  · 20분 넘게 회의·결재만 계속이면 그래도 보냄 · 주문·대기 처리 중엔 20분이 지나도 절대 안 보냄
//  · 보낸 뒤엔 서버 버전(st.v)이 새 버전이 될 때까지 '🔄 서버 새 버전으로 바꾸는 중' (최대 3분)
//  · 예전 서버(bz 없음)는 예전처럼 바로 보냄 (runner 가 주문·회의를 기다림)
//  · ⏳ v228.41 서버 새 버전 30분 간격: 한 번 바뀐 뒤 다음 바꾸기는 30분 뒤 (바뀐 때를 pt.srvUpdLast 에 남김) · 급한 버전(update.js APP_URGENT)은 바로
//    30분 간격을 먼저 보고 → 그다음 예전 바쁨 규칙 (20분 회의 넘기기는 30분이 끝난 때부터 셈)
import { verCmp } from './update.js';
export const SU = Object.freeze({ checkMs: 30e3, forceMs: 20 * 60e3, gapMs: 90e3, max: 20, goingMs: 3 * 60e3, key: 'pt.srvUpdQ', spaceMs: 30 * 60e3, lastKey: 'pt.srvUpdLast' });
export const SU_MSG = Object.freeze({
  ready: (v, why) => `⏳ 새 버전 ${v} 준비됨 · ${why === '주문' || why === '대기' ? '주문' : '회의'} 끝나면 바꿈`,
  go: (v, force) => `🆕 서버 앱을 새 버전(${v})으로 바꿔요${force ? ' (20분 넘게 기다려서 · 주문 없을 때)' : ' (회의·주문 없을 때)'}`,
  done: v => `✓ 서버 새 버전 ${v} 적용됨`,
  later: m => `⏳ 서버가 아직 바빠요 · 다시 볼게요 (${m})`,
  sent: '🔄 서버가 새 버전으로 바꾸는 중 (답은 아직 · 서버 버전이 바뀌면 끝)', // 🔄 v228.35 runner 는 바꾸기를 마친 뒤에야 답함 (최대 몇 분) → 폰 명령이 먼저 시간 초과
  chip: '🔄 서버 새 버전으로 바꾸는 중',
  space: (v, min) => `⏳ 서버 새 버전 ${v} 준비됨 · ${min}분 뒤 바꿈 (30분 간격)`, // ⏳ v228.41
});
// 20분이 지나도 기다리는 바쁨 (주문 도중엔 절대 안 바꿈)
export const NO_FORCE = new Set(['주문', '대기']);
const vnorm = v => String(v ?? '').trim().replace(/^pt-/, '').replace(/[^\w.-]/g, '').slice(0, 24);
const load = ls => { try { const r = JSON.parse(ls?.getItem?.(SU.key) || 'null'); return r && typeof r === 'object' ? r : null; } catch { return null; } };
const save = (ls, r) => { try { if (r) ls?.setItem?.(SU.key, JSON.stringify(r)); else ls?.removeItem?.(SU.key); } catch { /* 메모리만 */ } };
// ⏳ v228.41 서버에 새 버전이 마지막으로 적용된 때 { v, at }
export const lastLoad = ls => { try { const r = JSON.parse(ls?.getItem?.(SU.lastKey) || 'null'); return r && Number.isFinite(+r.at) ? { v: String(r.v || ''), at: +r.at } : null; } catch { return null; } };
const lastSave = (ls, v, at) => { try { ls?.setItem?.(SU.lastKey, JSON.stringify({ v, at })); } catch { /* 메모리만 */ } };
// 30분 간격이 남은 ms (0 = 바꿔도 됨) · 급한 버전은 0 · 시계가 거꾸로면 0
export function spaceLeft({ last, now = Date.now(), spaceMs = SU.spaceMs, urgent = false } = {}) {
  if (urgent || !last || !(last.at > 0) || now < last.at) return 0;
  return Math.max(0, last.at + spaceMs - now);
}

// 지금 보낼까? (순수) → { go, force, why }
//  bz: 서버 바쁜 이유 (undefined = 예전 서버 · 모름) · since: 이 버전을 처음 본 때
export function srvUpdWant({ bz, since = 0, now = Date.now(), forceMs = SU.forceMs } = {}) {
  if (bz === undefined || bz === null) return { go: true, force: false, why: 'old' };
  const why = String(bz || '');
  if (!why) return { go: true, force: false, why: '' };
  if (NO_FORCE.has(why)) return { go: false, force: false, why };
  if (since > 0 && now - since >= forceMs) return { go: true, force: true, why };
  return { go: false, force: false, why };
}

// 🔄 v228.262 서버가 새 앱을 아직 못 봤어도 폰이 더 새 버전이면 바로 바꾸라고 보냄 (runner 가 그때 다시 확인) → 폰과 서버가 같이 바뀜
export const suVer = (newVer, v, appV) => (vnorm(v) && vnorm(appV) && verCmp(vnorm(appV), vnorm(v)) > 0 && vnorm(newVer) !== vnorm(appV) ? { newVer: appV, own: 1 } : { newVer });
// o: { appV, send(): Promise<{ok,msg}>, log(text), ls, now(), local(): 이 폰이 바쁨 (서버 모드 바꾸는 중 등) }
export function makeSrvUpd({ appV = '', send, log = () => {}, ls = globalThis.localStorage, now = () => Date.now(), local = () => false, checkMs = SU.checkMs, forceMs = SU.forceMs, gapMs = SU.gapMs, max = SU.max, goingMs = SU.goingMs, spaceMs = SU.spaceMs, urgent = false } = {}) {
  let r = load(ls); // { v, since, n, at, said, going }
  let checkAt = 0, inFlight = false;
  const put = x => { r = x; save(ls, r); };
  const api = {
    // srv: { newVer, bz, v } (서버가 알려 준 것) · 1초마다 불러도 됨 (30초마다만 봄)
    step(srv = {}) {
      const t = now(), mine = vnorm(appV), nv = vnorm(srv.newVer), cur = vnorm(srv.v);
      // 서버가 새 버전으로 바뀜 → 끝
      if (r?.v && !r.done && cur && cur === r.v) { if (r.going || r.n) { log(SU_MSG.done(r.v)); lastSave(ls, r.v, t); } put({ v: r.v, done: 1 }); return { state: 'done' }; } // ⏳ v228.41 바꾼 때 남김 (30분 간격)
      if (r?.going && t - r.going > goingMs) put({ ...r, going: 0 }); // 3분 넘게 소식 없음 → 다시 기다림 (칩은 내림)
      // 🔄 v228.35 newVer 를 아직 모름 (이 연결의 hi 전 · 앱을 막 엶) → 기록을 지우지 않음 (20분 시계·'준비됨' 줄이 열 때마다 처음부터이던 것)
      if (srv.newVer == null || !mine) return { state: 'idle' };
      // 지우는 건: 서버가 '새 앱 없음' 이라고 알림 · 또는 서버가 이미 그 버전 · 폰보다 다른 버전이면 그냥 기다림 (폰이 먼저 새 앱)
      if (!nv || (cur && cur === nv)) { if (r && !r.going && !r.done) put(null); return { state: 'idle' }; }
      if (nv !== mine) return { state: 'idle' };
      if (r?.done && r.v === nv) return { state: 'idle' }; // 이 버전은 끝 (스트림을 다시 잇기 전까지 newVer 가 남아 있어도 다시 안 보냄)
      if (!r || r.v !== nv) put({ v: nv, since: t, n: 0, at: 0, said: '', going: 0 });
      if (inFlight || r.going) return { state: 'going' };
      if (checkAt && t - checkAt < checkMs && t >= checkAt) return { state: 'wait' };
      checkAt = t;
      // ⏳ v228.41 30분 간격 먼저 (급한 버전은 바로) · 한 번만 알림
      let urg = false; try { urg = !!(typeof urgent === 'function' ? urgent() : urgent); } catch { urg = false; }
      const last = lastLoad(ls), left = spaceLeft({ last, now: t, spaceMs, urgent: urg });
      if (left > 0) { if (r.spSaid !== nv) { log(SU_MSG.space(nv, Math.max(1, Math.ceil(left / 60e3)))); put({ ...r, spSaid: nv }); } return { state: 'wait', why: 'space', left }; }
      let busyHere = false; try { busyHere = !!local(); } catch { busyHere = true; }
      if (busyHere) return { state: 'wait', why: 'local' };
      const sinceEff = !urg && last && last.at > 0 && t >= last.at ? Math.max(+r.since || 0, Math.min(t, last.at + spaceMs)) : r.since; // 20분 회의 넘기기는 30분 간격이 끝난 때부터
      const w = srvUpdWant({ bz: srv.bz, since: sinceEff, now: t, forceMs });
      if (!w.go) {
        if (r.said !== nv) { log(SU_MSG.ready(nv, w.why)); put({ ...r, said: nv }); }
        return { state: 'wait', why: w.why };
      }
      if ((+r.n || 0) >= max) return { state: 'max' };
      if (r.at && t - r.at < gapMs && t >= r.at) return { state: 'wait', why: 'gap' };
      put({ ...r, n: (+r.n || 0) + 1, at: t, going: t });
      log(SU_MSG.go(nv, w.force));
      inFlight = true;
      Promise.resolve().then(() => send()).then(x => x, e => ({ ok: false, msg: String(e?.message || e) })).then(x => {
        inFlight = false;
        const msg = String(x?.msg || '').slice(0, 80);
        // runner: '새 앱으로 (v…)' · '주문·회의 중이라 나중에' · '이미 새 앱이에요' · 그 밖 (끊김 등)
        // 🔄 v228.35 시간 초과(lost) = 보냈지만 답 모름 (runner 는 기다림·다시 열기를 마친 뒤에 답함) → 바꾸는 중 그대로 (st.v 가 바뀌거나 3분)
        if (x?.lost) { log(SU_MSG.sent); return; }
        if (!x?.ok || /나중에|바꾸는 중|다시 여는 중/.test(msg)) { if (r?.v === nv) put({ ...r, going: 0 }); log(SU_MSG.later(msg || '답 없음')); return; }
        if (srv.own && /이미 새 앱/.test(msg)) { if (r?.v === nv) put({ ...r, going: 0 }); return; } // 서버 쪽엔 새 파일이 아직 안 보임 → 90초 뒤 다시
        if (/이미 새 앱/.test(msg)) { log(SU_MSG.done(nv)); put({ v: nv, done: 1 }); return; } // (이미 새 앱 = 이번에 바꾼 게 아님 → 30분 시계 안 건드림)
        log(`🆕 서버 앱 바꾸기: ✓ ${msg}`); // going 은 서버 버전(st.v)이 바뀔 때까지 그대로 (최대 3분)
      });
      return { state: 'going', force: w.force };
    },
    // 칩·띠: 서버가 새 버전으로 다시 켜지는 중
    going() { return !!(inFlight || (r?.going && !r.done && now() - r.going <= goingMs)); },
    get() { return r ? { ...r } : null; },
  };
  return api;
}
