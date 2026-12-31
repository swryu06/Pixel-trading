import { readFileSync, readdirSync, statSync, openSync, fstatSync, closeSync, constants as FC } from 'node:fs';
import path from 'node:path';
import { atomicWrite } from './mode.mjs';
import { gzipSync } from 'node:zlib';
import { fnv2, DENY_KEYS, validKey } from './synccore.mjs';
// ☁️ 24시간 매매 서버: runner 가 쓰는 순수 함수 (테스트 가능, 네트워크·브라우저 없음)
// pt-srv-ver: srv-5.1  (runner.mjs · lib.mjs · mode.mjs · stream.mjs · mirror.mjs · synccore.mjs · package.json 이 같아야 설치됨)
// 키·비밀번호는 절대 밖으로 내보내지 않음: 상태 응답·설정 명령·로그 모두 여기서 걸러짐

// app/js/backup.js SECRET_KEYS 와 같아야 함 (테스트가 확인)
export const SECRET_KEYS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat', 'fenceTok'];
// 폰에서 보낸 설정으로 서버 쪽 값이 바뀌면 안 되는 것 (키 + 서버 주소)
export const STRIP_KEYS = new Set([...SECRET_KEYS, 'relayIP', 'toss']); // 🔑 v228 toss: 토스 키 칸 (서버 키 파일에만 · 폰 설정으로 못 넣음)
// 상태 응답에서 이름만 봐도 비밀인 칸은 통째로 뺌
const SECRET_NAME = /secret|token|apikey|api_key|password|passwd|relaykey|privatekey|fencetok/i;

export const SRV_VER = 'srv-5.1';
// 폰에서 오는 명령 (☁️ v228) · 버튼마다 하나 · cid 로 두 번 실행 안 함
export const CMDS = new Set(['start', 'stop', 'pause', 'resume', 'auto', 'analyze', 'settings', 'sell', 'extsell', 'ackAudit', 'reload', 'update']);
// 같은 서버 안(pt-keys)에서만: 키 파일 다시 읽기 (Caddy 를 거친 요청은 거절)
// 서버 안에서만 (pt-keys · pt-srv-stop): keys = 키 파일 다시 읽기 · hold = 끄기 전 새 매수 멈춤({on:true} · 한가해지길 기다림) / 되돌리기({on:false})
// 🔧 z2회차: flatchk = 다시 깔기 전 빗썸으로 서버 코인 0 확인 (srv-install.sh)
export const LOCAL_CMDS = new Set(['keys', 'hold', 'flatchk']);
// 서버 모드가 켜져 있어야 하는 명령 (새로 사기 시작 · 서버가 주문)
export const BUY_CMDS = new Set(['start', 'auto', 'resume', 'analyze']);
export const TRADE_CMDS = new Set(['sell', 'extsell']);
export const BODY_MAX = 64 * 1024;
export const PORT = 8790;

const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);

// 설정 객체에서 키·서버 주소를 깊게 뺀 사본
export function stripSecrets(o, depth = 0) {
  if (depth > 8) return undefined;
  if (Array.isArray(o)) return o.map(x => stripSecrets(x, depth + 1));
  if (!plain(o)) return o;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (STRIP_KEYS.has(k) || SECRET_NAME.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = stripSecrets(v, depth + 1);
  }
  return out;
}

// 글자 속에 진짜 키 값이 섞여 있으면 *** 로 (로그·오류 문구용)
export function redactValues(text, values = []) {
  let s = String(text ?? '');
  for (const v of values) if (typeof v === 'string' && v.length >= 6) s = s.split(v).join('***');
  return s;
}

// 키 값 목록 (secrets.json 에서 6자 이상인 값만)
export const secretValues = obj => plain(obj) ? Object.values(obj).filter(v => typeof v === 'string' && v.trim().length >= 6).map(v => v.trim()) : [];

// 🔁 v227 반복 검사: 거울·상태에서 가릴 값은 진짜 키만 (채팅 번호·서버 주소처럼 숫자로만 된 값은 숫자 속을 깨뜨림)
export const CRED_FIELDS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'fenceTok'];
export const maskValues = obj => plain(obj) ? CRED_FIELDS.map(f => obj[f]).filter(v => typeof v === 'string' && v.trim().length >= 8 && !/^[\d.]+$/.test(v.trim())).map(v => v.trim()) : [];

// JSON 값 안의 글자(와 칸 이름)만 고침 · 숫자·구조는 그대로라 늘 올바른 JSON
export function maskLeaves(v, fn) {
  if (typeof v === 'string') return fn(v);
  if (Array.isArray(v)) return v.map(x => maskLeaves(x, fn));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[fn(k)] = maskLeaves(x, fn); return o; }
  return v;
}

// 상태 응답: 키 이름 빼고, 남은 글자에서 키 값도 지움 (글자 칸만 · 숫자는 안 건드림)
export function sanitizeStatus(st, values = []) {
  const clean = stripSecrets(plain(st) ? st : {});
  return maskLeaves(JSON.parse(JSON.stringify(clean)), s => redactValues(s, values));
}

// 폰에서 온 명령 검사 → { cmd, arg?, cid?, dev? } 또는 { err }
const MKT = /^KRW-[A-Z0-9]{1,20}$/;
const CID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const num = (v, lo, hi) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : null);
export function parseCmd(raw) {
  let b;
  try { b = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw; } catch { return { err: 'JSON 아님' }; }
  if (!plain(b)) return { err: 'JSON 아님' };
  const cmd = String(b.cmd || '');
  if (!CMDS.has(cmd) && !LOCAL_CMDS.has(cmd)) return { err: '모르는 명령' };
  const out = { cmd };
  if (b.cid != null) { if (typeof b.cid !== 'string' || !CID_RE.test(b.cid)) return { err: 'cid 모양이 틀려요' }; out.cid = b.cid; }
  if (typeof b.dev === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(b.dev)) out.dev = b.dev;
  const a = plain(b.arg) ? b.arg : {};
  switch (cmd) {
    case 'hold': out.arg = { on: a.on === true }; return out;
    case 'auto': {
      // 켜기/끄기를 정해서 보냄 (두 번 눌러도 뒤집히지 않게) · on 이 없으면 앱이 바꿈
      const on = typeof a.on === 'boolean' ? a.on : typeof b.on === 'boolean' ? b.on : undefined;
      const arg = {};
      if (on !== undefined) arg.on = on;
      if (Array.isArray(a.coins)) arg.coins = a.coins.filter(m => typeof m === 'string' && MKT.test(m)).slice(0, 50);
      for (const [k, lo, hi] of [['maxBuys', 0, 100], ['untilMs', 0, 9e15], ['minConf', 0, 100]]) { const v = num(a[k], lo, hi); if (v != null) arg[k] = v; }
      if (typeof a.sellAtEnd === 'boolean') arg.sellAtEnd = a.sellAtEnd;
      if (Object.keys(arg).length) out.arg = arg;
      return out;
    }
    case 'settings': {
      const p = plain(a.patch) ? a.patch : plain(b.settings) ? b.settings : null;
      if (!p) return { err: '설정 없음' };
      out.arg = { patch: stripSecrets(p) };
      return out;
    }
    case 'sell': case 'ackAudit':
      if (typeof a.m !== 'string' || !MKT.test(a.m)) return { err: '코인 이름이 틀려요' };
      out.arg = { m: a.m }; return out;
    case 'extsell':
      if (typeof a.m !== 'string' || !MKT.test(a.m)) return { err: '코인 이름이 틀려요' };
      out.arg = { m: a.m, ...(typeof a.uuid === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(a.uuid) ? { uuid: a.uuid } : {}), ...(Number.isFinite(+a.at) ? { at: +a.at } : {}), ...(a.v != null && a.v !== '' && Number.isFinite(+a.v) && +a.v >= 0 ? { v: +a.v } : {}) };
      return out;
    case 'stop': if (typeof a.hard === 'boolean') out.arg = { hard: a.hard }; return out;
    default: return out;
  }
}

// 🔧 v228 z3회차: 크롬이 기록을 잃었나 = 서버 사본(state)이 크롬 디스크의 state 보다 새것인가
//  앱이 saveState 마다 늘기만 하는 savedAt 을 찍음 (store.js) · 사본은 페이지 메모리에서 1초 뒤 fsync 로 씀 → 크롬이 깨끗이 못 닫히면(브라우저·상자 죽음) 디스크가 최대 ~1분 늦음
//  전엔 비교할 칸이 없어 앱 보유가 0 개일 때만 되살렸음 (방금 산 코인이 손절 없이 · 방금 판 코인이 유령으로)
export const stTs = o => { if (!o || typeof o !== 'object') return 0; for (const v of [o.savedAt, o.at]) { const n = typeof v === 'number' ? v : Date.parse(v); if (Number.isFinite(n) && n > 0) return n; } return 0; };
// 🔧 v228 z4회차: bootAt = 페이지가 열릴 때 크롬 디스크의 savedAt (앱이 열리자마자 다시 저장해도 그 전 값으로 비교)
export function mirrorNewer(a, m, bootAt = 0) {
  if (!m || typeof m !== 'object') return false;
  if (!a || typeof a !== 'object') return true;
  const tA = +bootAt > 0 ? Math.min(stTs(a) || Infinity, +bootAt) : stTs(a), tM = stTs(m), pos = o => (Array.isArray(o.positions) ? o.positions.length : 0);
  if (tA || tM) return tM > tA;
  return pos(a) === 0 && pos(m) > 0; // 둘 다 시각이 없음 (예전 앱): 예전처럼
}

// sw.js 의 const V = '...' 읽기
export function parseSwVersion(text) {
  const m = String(text || '').match(/const\s+V\s*=\s*['"]([^'"]{1,40})['"]/);
  return m ? m[1] : '';
}

export const WATCH = { staleMs: 180e3, forceMs: 600e3, noAppMs: 180e3, noAppFails: 3, noAppMaxMs: 30 * 60e3, noAppHoldMaxMs: 180e3, everyMs: 30e3 };
// 🔧 v228 r5회차: 서버가 주인인데 근무를 못 켬 (mode(true)·start 실패 · proto 가 늦음 · 끄기 이어서 못 함) → 다시 하기 (30초 → 1 → 2 → 최대 5분 · 4번 실패면 페이지를 다시 엶)
export const START = Object.freeze({ firstMs: 30e3, maxMs: 300e3, reopenAfter: 4 });
export function startRetry(s) {
  if (!s?.pend) return { go: false };
  const gap = Math.min(START.maxMs, START.firstMs * 2 ** Math.max(0, Math.min(10, (s.tries || 0) - 1)));
  if ((s.tries || 0) > 0 && s.now - (s.lastTry || 0) < gap) return { go: false };
  return { go: true, reopen: (s.tries || 0) >= START.reopenAfter };
}

// 🔧 v228 4회차: 폰에 보내는 엔진 멈춤 초(eb) · 서버가 페이지를 다시 여는 중(busy · opening)이거나 페이지를 못 보면 안 보냄
//  (다시 열기 전 비우는 90초 동안은 감시가 박동을 못 읽어 eb 가 늘기만 함 → 살아서 손절 보는 서버 옆에서 폰 🆘 가 켜졌음)
//  또 감시가 최근(freshMs)에 박동을 읽으려 했을 때만 (다시 열기가 실패해 busy 가 막 풀린 때 · 옛 박동으로 보내지 않음)
//   읽기는 했는데 실패(페이지가 멈춤 · tried 만 새로움)면 보냄 = 진짜 멈춤
//  s = { trade, phaseIdle, qBusy, busy, opening, alive, beat: {at, running, pos, seen, tried}, now }
//  🔧 v228 r5회차: 서버가 주인이고 보유가 있는데 새 페이지가 근무를 못 켬(앱이 안 켜짐 · start·mode 실패 = pend) → 2분 넘으면 eb (그 뒤 지난 초)
//   (전엔 새 페이지의 running 만 봐서 0 개 · 폰 칩은 초록인데 손절을 아무도 안 봄) · 대표님이 '멈춤'을 누른 건 pend 가 아님 (eb 없음)
//   s += { hold (서버가 가진 보유 수 · 페이지 st·snap·사본), pend (근무를 못 켠 때부터 ms · 0 = 아님), resume (끄기 이어서 기다림 · phase flatten 이어도) }
export const EB = Object.freeze({ freshMs: 75e3, unwatchedMs: 120e3 });
// 🔧 v228 5회차: st 가 eq(자산 추정)만 바꿨으면 백업(state·run) 다시 안 씀
export const stNeedsDurable = d => !!d && typeof d === 'object' && Object.keys(d).some(k => k !== 'eq');
// 🔧 v228 6회차: 페이지가 죽었을 때 스트림 snap 이 몇 시간 전 보유를 보내지 않게
//  page(d) = 살아 있는 페이지에서 만든 snap · st(d) = 그 뒤 페이지가 보낸 st 변화(pos·run·day·cash…)를 계속 덧씀
//  fallback(fromMirror) = 페이지가 없을 때: 마지막 snap(없으면 사본) 위에 그 뒤 st 를 덧씌움 → 지금 보유 · down 표시
export class SnapKeep {
  constructor() { this.last = null; this.live = {}; this.at = {}; this.n = 0; }
  mark() { return this.n; } // snap 을 부르기 전에 · 그 사이에 온 st 는 snap 뒤에도 남김
  page(d, mark = this.n) {
    if (!d || typeof d !== 'object') return;
    this.last = d;
    for (const k of Object.keys(this.live)) if (!(this.at[k] > mark)) { delete this.live[k]; delete this.at[k]; }
  }
  st(d) { if (!d || typeof d !== 'object' || Array.isArray(d)) return; this.n++; for (const k of Object.keys(d)) { this.live[k] = d[k]; this.at[k] = this.n; } }
  fallback(fromMirror) { const base = this.last || (typeof fromMirror === 'function' ? fromMirror() : {}) || {}; return { ...base, ...this.live, down: 'srv-page' }; }
}
export function ebExtra(s) {
  const b = s?.beat || {};
  if (s?.trade && (s.phaseIdle || s.resume) && !s.qBusy && !s.busy && !s.opening && s.alive && +s.hold > 0 && +s.pend > 0 && s.now - s.pend > EB.unwatchedMs) {
    return { eb: Math.max(0, (s.now - s.pend) / 1e3) };
  }
  if (!s?.trade || !s.phaseIdle || s.qBusy || s.busy || s.opening || !s.alive) return {};
  if (!b.running || !(b.pos > 0) || !(b.at > 0) || !(b.seen > 0)) return {};
  if (s.now - Math.max(+b.seen || 0, +b.tried || 0) > EB.freshMs) return {};
  return { eb: Math.max(0, (s.now - b.at) / 1e3) };
}
// 박동 읽은 것 (seen = 서버가 읽은 때)
export const beatOf = (st, now = Date.now()) => ({ at: +st?.beatAt || 0, running: !!st?.running, pos: Array.isArray(st?.positions) ? st.positions.length : 0, seen: now });

// 감시: 지금 페이지를 다시 열어야 하나
// s = { now, loadedAt, beatAt, running, ready, idle, crashed, fails (연속으로 앱이 답 안 한 횟수), noapps (앱 없음으로 다시 연 횟수), hold (서버가 주인일 때 보유 수) }
export function decideWatch(s) {
  if (s.crashed) return { reload: true, why: 'crash' };
  const now = s.now, since = now - (s.loadedAt || 0);
  if (!s.ready) {
    // 한두 번 답이 늦은 건 넘김 (바쁠 때) · 계속 안 되면 다시 엶 · 앱 없음이 되풀이되면 점점 늦게 (3분 → 최대 30분)
    //  🔧 v228 r5회차: 서버 보유가 있으면(hold) 3분을 넘기지 않음 (손절을 아무도 안 보는 중)
    const wait = Math.min(s.hold > 0 ? WATCH.noAppHoldMaxMs : WATCH.noAppMaxMs, WATCH.noAppMs * 2 ** Math.max(0, Math.min(10, s.noapps || 0)));
    if (since > wait && (s.fails || 0) >= WATCH.noAppFails) return { reload: true, why: 'noapp' };
    return { reload: false, why: 'loading' };
  }
  if (!s.running) return { reload: false, why: 'off' };
  const stale = now - Math.max(Number(s.beatAt) || 0, s.loadedAt || 0);
  if (stale <= WATCH.staleMs) return { reload: false, why: 'ok' };
  if (s.idle) return { reload: true, why: 'stale' };
  if (stale > WATCH.forceMs) return { reload: true, why: 'stale-force' };
  return { reload: false, why: 'stale-busy' };
}

// 새 앱 버전: 알아서 바꾸지 않음 (실전 돈) · 폰에서 대표님이 '새 앱 받기' 를 눌렀을 때만
export function decideUpdate(s) {
  if (!s.newV || !s.curV || s.newV === s.curV) return { reload: false, why: 'same' };
  return { reload: true, why: 'update' };
}

// ☁️ v228 크롬 메모리 정리: 보유·주문 없고 한가할 때 (55% 넘음 또는 하루 지나고 새벽 3~6시) · 아주 많으면(80%) 보유가 있어도 손절까지 2% 넘게 남았을 때만
// s = { rssMB, totalMB, upMs, sinceRecycleMs, kstHour, flat, idle, meeting, minStopDistPct (보유 없으면 null) }
//  limitMB: 서비스 메모리 한도 (systemd MemoryHigh · 없으면 MemoryMax) 가 있으면 그것에 대한 % (85% · 97%) → 한도(느려짐·끊김)에 닿기 전에 정리
//  🔧 v228 검사 #22: 단타 손절은 0.5~1.5% 라 2% 로는 영영 안 됨 → 0.6% · 그래도 아주 아주 많으면(92% · 한도 99%) 손절 거리와 상관없이 (크롬이 죽는 것보다 짧은 공백이 나음)
export const RECYCLE = { softPct: 55, hardPct: 80, extremePct: 92, limSoftPct: 85, limHardPct: 97, limExtremePct: 99, ageMs: 24 * 3600e3, minDistPct: 0.6, nightFrom: 3, nightTo: 6 };
export function recycleBase(s) {
  const lim = +s.limitMB > 0 && (!(s.totalMB > 0) || +s.limitMB < s.totalMB);
  return lim ? { base: +s.limitMB, soft: RECYCLE.limSoftPct, hard: RECYCLE.limHardPct, extreme: RECYCLE.limExtremePct } : { base: +s.totalMB || 0, soft: RECYCLE.softPct, hard: RECYCLE.hardPct, extreme: RECYCLE.extremePct };
}
// cgroup memory.high · memory.max 글 → 한도 MB (없음 'max' → null) · 둘 다 있으면 작은 것
export function cgLimitMB(highTxt, maxTxt) {
  const mb = t => { const n = Number(String(t ?? '').trim()); return Number.isFinite(n) && n > 0 ? Math.round(n / 1048576) : null; };
  const a = [mb(highTxt), mb(maxTxt)].filter(x => x != null);
  return a.length ? Math.min(...a) : null;
}
// 🚑 v228.147 memory.stat 글 → { 이름: 바이트 }
export function cgStat(txt) {
  const o = {};
  for (const l of String(txt ?? '').split('\n')) { const m = l.trim().match(/^([a-z_]+)\s+(\d+)$/); if (m) o[m[1]] = +m[2]; }
  return o;
}
// 🚑 v228.147 페이지 캐시(파일 캐시)를 뺀 메모리 MB: memory.current − inactive_file → 없으면 anon + kernel(또는 kernel_stack+slab+sock) → 없으면 memory.current (예전)
//  (memory.current 는 크롬 디스크·IndexedDB 파일 캐시까지 세서 MemoryHigh 에 늘 붙어 있었음 → 5분마다 '메모리 정리' 로 페이지를 다시 열었음)
export function cgUsedMB(curTxt, statTxt) {
  const MB = 1048576, cur = Number(String(curTxt ?? '').trim()), st = cgStat(statTxt), ok = v => Number.isFinite(v) && v >= 0;
  if (cur > 0 && ok(st.inactive_file) && st.inactive_file < cur) return Math.round((cur - st.inactive_file) / MB);
  if (ok(st.anon) && st.anon > 0) {
    const k = ok(st.kernel) ? st.kernel : (st.kernel_stack || 0) + (st.slab || 0) + (st.sock || 0) + (st.pagetables || 0);
    return Math.round((st.anon + k) / MB);
  }
  return cur > 0 ? Math.round(cur / MB) : null;
}
// 🚑 v228.147 정리 사이 쉬기: 정리(mem·critical)는 지난 정리에서 60분 뒤 · 지난 정리가 메모리를 10% 넘게 못 줄였으면 6시간 뒤 · 'extreme' 은 30분 뒤 (크롬이 죽으면 crash 길은 그대로)
//  s.lastGoMs = 지난 정리부터 ms (기록 없으면 null) · s.lastDrop = 지난 정리가 줄인 몫 (0.25 = 25% · 모르면 null)
export const RECYCLE_GAP = Object.freeze({ coolMs: 60 * 60e3, extremeMs: 30 * 60e3, minDrop: 0.10, noHelpMs: 6 * 3600e3 });
const gapOf = s => (s.lastGoMs == null || !Number.isFinite(+s.lastGoMs) ? null : +s.lastGoMs);
export function recycleHold(s, why) {
  const g = gapOf(s); if (g == null) return null;
  if (why === 'extreme') return g < RECYCLE_GAP.extremeMs ? 'cool' : null;
  if (g < RECYCLE_GAP.coolMs) return 'cool';
  if (why !== 'age' && s.lastDrop != null && Number.isFinite(+s.lastDrop) && +s.lastDrop < RECYCLE_GAP.minDrop && g < RECYCLE_GAP.noHelpMs) return 'nohelp';
  return null;
}
export function decideRecycle(s) {
  const d = decideRecycle0(s);
  if (!d.go) return d;
  const h = recycleHold(s, d.why);
  return h ? { go: false, why: h, pct: d.pct, want: d.why } : d;
}
function decideRecycle0(s) {
  const B = recycleBase(s);
  const pct = B.base > 0 ? (s.rssMB / B.base) * 100 : 0;
  if (!s.flat && pct > B.extreme && !s.intents) return { go: true, why: 'extreme', pct, held: true }; // 주문 중만 아니면 회의 중이어도
  if (!s.idle || s.meeting) return { go: false, why: 'busy', pct };
  const night = s.kstHour >= RECYCLE.nightFrom && s.kstHour < RECYCLE.nightTo;
  const old = (s.sinceRecycleMs ?? s.upMs ?? 0) > RECYCLE.ageMs;
  if (s.flat) {
    if (pct > B.soft) return { go: true, why: 'mem', pct };
    if (old && night) return { go: true, why: 'age', pct };
    return { go: false, why: 'ok', pct };
  }
  if (pct > B.hard) {
    if (s.minStopDistPct != null && s.minStopDistPct >= RECYCLE.minDistPct) return { go: true, why: 'critical', pct, held: true };
    return { go: false, why: 'wait-stop', pct, warn: true };
  }
  return { go: false, why: 'held', pct };
}

// ☁️ v228 페이지를 (다시) 연 뒤 근무 상태: 서버 사본(거울) 'run' 이 먼저 (예전 페이지가 닫히기 전에 저장 · 잠깐 멈춤(drain) 값이 아닌 원래 값)
//  새 페이지가 지금 읽어 주는 run 은 쓰지 않음 (엔진이 아직 안 돌아 run:false · 잠깐 멈춤으로 저장된 kill 이 들어 있음) · 없으면 null (앱이 지난 근무로)
export function runAfterOpen(mirrorRun) {
  return plain(mirrorRun) && 'run' in mirrorRun ? { run: !!mirrorRun.run, auto: !!mirrorRun.auto, kill: !!mirrorRun.kill } : null;
}

// ☁️ v228 잔고 대조 (5분): 서버 보유 수량 vs 빗썸 (balance+locked) · 5,000원 아래 먼지 · 주문 중인 코인은 뺌
// pos = [{ m, q }] · accounts = 빗썸 /v1/accounts · intents = [m] · prices = { m: 원 }
export const AUDIT = { dustKrw: 5000, everyMs: 5 * 60e3, strikes: 2, dedupeMs: 30 * 60e3, relTol: 0.02 };
export function auditCompare({ pos = [], accounts = [], intents = [], prices = {} } = {}) {
  const bit = new Map();
  for (const a of Array.isArray(accounts) ? accounts : []) {
    if (!plain(a) || typeof a.currency !== 'string' || a.currency === 'KRW' || a.currency === 'P') continue;
    const unit = a.unit_currency || 'KRW';
    bit.set(`${unit}-${a.currency}`, (+a.balance || 0) + (+a.locked || 0));
  }
  const srv = new Map();
  for (const p of Array.isArray(pos) ? pos : []) { const m = p?.m ?? p?.market; if (typeof m === 'string') srv.set(m, (srv.get(m) || 0) + (+(p.q ?? p.qty) || 0)); }
  const skip = new Set(Array.isArray(intents) ? intents : []);
  const diffs = [];
  for (const m of new Set([...srv.keys(), ...bit.keys()])) {
    if (skip.has(m)) continue;
    const s = srv.get(m) || 0, b = bit.get(m) || 0, px = +prices[m] || 0;
    const gap = Math.abs(s - b);
    if (gap <= Math.max(s, b) * AUDIT.relTol) continue;
    if (px > 0 && gap * px < AUDIT.dustKrw) continue;
    if (!(px > 0) && s === 0) continue; // 값 모르는 빗썸 쪽 먼지(에어드롭 등)는 넘김
    diffs.push({ m, srv: s, bit: b });
  }
  return diffs;
}
// 두 번 연속 다를 때만 · 코인마다 30분에 한 번 알림 · 확인(ackAudit) 누르면 다시 셈
export class AuditCtl {
  constructor({ now = Date.now } = {}) { this.now = now; this.prev = new Set(); this.sent = new Map(); this.hold = new Set(); this.last = { at: 0, ok: true, n: 0, diffs: [] }; }
  feed(diffs, { resolved = [] } = {}) {
    const cur = new Set(), out = [];
    for (const d of diffs || []) {
      if (resolved.includes(d.m)) continue;
      cur.add(d.m);
      if (this.prev.has(d.m)) {
        this.hold.add(d.m);
        const t = this.now();
        if (t - (this.sent.get(d.m) ?? -Infinity) >= AUDIT.dedupeMs) { this.sent.set(d.m, t); out.push(d); }
      }
    }
    for (const m of [...this.hold]) if (!cur.has(m)) this.hold.delete(m);
    this.prev = cur;
    this.last = { at: this.now(), ok: !this.hold.size, n: this.hold.size, diffs: (diffs || []).filter(d => this.hold.has(d.m)).slice(0, 20).map(d => ({ m: String(d.m), srv: +d.srv || 0, bit: +d.bit || 0 })) };
    return out; // 지금 알릴 것
  }
  ack(m) { this.hold.delete(m); this.prev.delete(m); this.sent.delete(m); this.last = { ...this.last, ok: !this.hold.size, n: this.hold.size, diffs: (this.last.diffs || []).filter(d => d.m !== m) }; }
}
export const auditText = d => `☁️ 서버 보유와 빗썸 잔고가 달라요: ${String(d.m).replace(/^KRW-/, '')} 서버 ${+(+d.srv).toFixed(8)} · 빗썸 ${+(+d.bit).toFixed(8)}`;

// 명령 번호(cid) 기억: 같은 버튼이 두 번 와도 한 번만 실행 (200개 · runner 를 다시 켜도 남음)
export class CidCache {
  constructor(file, { max = 200 } = {}) { this.file = file; this.max = max; this.m = new Map(); this.live = new Map(); }
  load() {
    try { const a = JSON.parse(readFileSync(this.file, 'utf8')); if (Array.isArray(a)) for (const [k, v] of a.slice(-this.max)) if (typeof k === 'string' && plain(v)) this.m.set(k, v); } catch { /* 처음 */ }
    return this;
  }
  get(cid) { return this.m.get(cid) || null; }
  set(cid, r) {
    this.m.delete(cid); this.m.set(cid, r);
    while (this.m.size > this.max) this.m.delete(this.m.keys().next().value);
    if (this.file) { try { atomicWrite(this.file, JSON.stringify([...this.m])); } catch { /* 메모리에는 남음 */ } }
  }
  // 같은 cid 가 처리 중이면 같은 결과를 기다림
  async run(cid, fn) {
    if (!cid) return fn();
    const old = this.get(cid);
    if (old) return { ...old, dup: true };
    if (this.live.has(cid)) return { ...(await this.live.get(cid)), dup: true };
    const p = (async () => { const r = await fn(); this.set(cid, r); return r; })();
    this.live.set(cid, p);
    try { return await p; } finally { this.live.delete(cid); }
  }
}

// 페이지 속 ptSrv 를 부르는 다리 (page.evaluate 만 씀) · proto 2
export function makeBridge(page, { timeoutMs = 20e3 } = {}) {
  // 🔧 리허설 5회차 fresh24: 크롬이 죽어 다시 여는 동안(page = null · 닫힌 페이지) 영어 'Cannot read properties of null (reading 'evaluate')'·
  //  'Target page … has been closed' 가 pt-srv-status·폰 서버 카드에 그대로 보였음 → 한국어 '앱 다시 열리는 중' (페이지 안에서 낸 한국어 오류는 그대로)
  const REOPEN = '앱 다시 열리는 중 (크롬)'; // mode.mjs pageErr 가 '열리는 중' 으로 알아봄
  const ev = async (fn, arg, ms = timeoutMs) => {
    const p = page();
    if (!p || (typeof p.isClosed === 'function' && p.isClosed())) throw new Error(REOPEN);
    let t;
    const late = new Promise((_, no) => { t = setTimeout(() => no(new Error('앱 응답 없음')), ms); });
    try { return await Promise.race([p.evaluate(fn, arg), late]); }
    catch (e) {
      const m = String(e?.message || e || '');
      if (!/[가-힣]/.test(m) && /Target|closed|crash/i.test(m)) throw new Error(REOPEN); // (mode.mjs pageErr 와 같은 뜻만 바꿈)
      throw e;
    } finally { clearTimeout(t); }
  };
  const call = async (name, arg, ms) => {
    const r = await ev(([n, a]) => { const f = globalThis.ptSrv?.[n]; if (typeof f !== 'function') throw new Error('앱에 ' + n + ' 없음'); return Promise.resolve(f.call(globalThis.ptSrv, a)).then(x => JSON.stringify(x ?? null)); }, [name, arg ?? null], ms);
    try { return JSON.parse(r); } catch { return null; }
  };
  return {
    async ready() { try { return !!(await ev(() => !!(globalThis.ptSrv && typeof globalThis.ptSrv.status === 'function'))); } catch { return false; } },
    async proto() { try { return +(await ev(() => (globalThis.ptSrv && +globalThis.ptSrv.proto) || 0)) || 0; } catch { return 0; } },
    async status() { const j = await ev(() => globalThis.ptSrv ? JSON.stringify(globalThis.ptSrv.status()) : null); return j ? JSON.parse(j) : null; },
    async idle() { try { return !!(await ev(() => !!(globalThis.ptSrv && globalThis.ptSrv.idle()))); } catch { return false; } },
    async cmd(name, arg) {
      const r = await ev(([n, a]) => Promise.resolve(globalThis.ptSrv.cmd(n, a)).then(x => JSON.stringify(x ?? {})), [name, arg ?? null]);
      try { return JSON.parse(r); } catch { return {}; }
    },
    call,
    snap() { return call('snap'); },
    stateH() { return call('stateH'); },
    async bootAt() { try { return +(await ev(() => (globalThis.ptSrv && typeof globalThis.ptSrv.bootAt === 'function' ? +globalThis.ptSrv.bootAt() || 0 : 0))) || 0; } catch { return 0; } },
    dump() { return call('dump', null, 60e3); },
    // 큰 값도 그대로 (글자) · 없으면 null
    async read(k) { const r = await ev(([n]) => Promise.resolve(globalThis.ptSrv.read(n)).then(x => (typeof x === 'string' ? x : x == null ? null : JSON.stringify(x))), [k], 60e3); return typeof r === 'string' ? r : null; },
    adopt(a) { return call('adopt', a, 120e3); },
    start(run) { return call('start', run); },
    park() { return call('park'); },
    audit() { return call('audit', null, 30e3); },
    async mode(on) { return call('mode', !!on); },
    // ☁️ v228 끄기(전부 팔기) · 페이지 안에서 (엔진이 빗썸 서명) · 폰 명령(CMDS)에는 없음
    offPos() { return call('offPos', null, 30e3); },
    offCancel(ms) { return call('offCancel', { markets: ms || [] }, 60e3); },
    offSell(a) { return call('offSell', a, 120e3); },
    offVerify(a) { return call('offVerify', a, 60e3); },
    // 새 매수·회의 막고 (exitOnly) 주문이 끝나길 기다림 · ms 안에 한가해지면 true
    async drain(ms = 90e3, step = 2e3, sleep = t => new Promise(r => setTimeout(r, t))) {
      try { await this.cmd('exitOnly', { on: true }); } catch { /* 앱이 답 없음 */ }
      for (let t = 0; t <= ms; t += step) { if (await this.idle()) return true; await sleep(step); }
      return false;
    },
    async undrain() { try { await this.cmd('undrain'); } catch { /* 그대로 */ } },
    // 값은 돌려받지 않음 (로그·응답에 남지 않게)
    async secrets(obj) { await ev(o => Promise.resolve(globalThis.ptSrv.secrets(o)).then(() => true), obj); return true; },
  };
}

// ☁️ v228.6 '모든 내용을 폰에도' GET /srv/data: 폰 화면용 서버 기록 (보기만)
//  app/js/backup.js SKIP · app/js/viewdata.js VD_DENY 와 같아야 함 (테스트가 확인) · DENY_KEYS 는 synccore
export const VIEW_SKIP = ['tgSent', 'tgStat', 'state', 'lastTick', 'console', 'cacheSeen', 'cacheGaps', 'newsCache', 'reuse', 'chartSel', 'lastResult', 'bkDay', 'quotaLog', 'mcap', 'errlog', 'errdays', 'fold', 'idbAsk', 'setupStats', 'buyStr', 'setupStatsTF', 'srvHost', 'srvRun', 'updReq', 'srvOn', 'srvSeq', 'srvChip', 'sosLog', 'dataUse', 'devId', 'robust'];
export const VD_DENY = ['state', 'run', 'settings', 'journal', 'console', 'lastTick', 'newsCache', 'aicache'];
export const VD_SHOW = ['buyStr', 'setupStats', 'setupStatsTF', 'robust']; // 🔧 v228.9 백업엔 안 넣지만 화면이 읽는 기록 (app/js/viewdata.js VD_SHOW 와 같아야 함)
const VIEW_DENY = new Set([...VIEW_SKIP.filter(k => !VD_SHOW.includes(k)), ...DENY_KEYS, ...VD_DENY]);
export const viewKeyOk = k => validKey(k) && /^[A-Za-z0-9_]+$/.test(k) && !VIEW_DENY.has(k);
export const VDC = Object.freeze({ partBytes: 48000, max: 16, maxBytes: 24 * 1024 * 1024, ttlMs: 5 * 60e3 });
// 키·태그별 gzip 조각 (5분 · 16개 · 24MB) · 페이지는 자르기만 (gzip·키 검사는 여기 Node 에서)
export class VdCache {
  constructor({ now = Date.now } = {}) { this.now = now; this.m = new Map(); }
  get(k, tag) { const c = this.m.get(`${k}|${tag}`); if (!c) return null; if (this.now() - c.at > VDC.ttlMs) { this.m.delete(`${k}|${tag}`); return null; } return c; }
  put(k, raw, tag, rows = 0) {
    const gz = gzipSync(Buffer.from(raw, 'utf8'));
    const parts = [];
    for (let j = 0; j < gz.length || j === 0; j += VDC.partBytes) parts.push(gz.subarray(j, j + VDC.partBytes).toString('base64url'));
    const c = { k, tag, h: fnv2(raw), n: parts.length, parts, z: gz.length, rows, at: this.now(), bytes: parts.reduce((a, p) => a + p.length, 0) };
    this.m.delete(`${k}|${tag}`); this.m.set(`${k}|${tag}`, c);
    const t = this.now();
    for (const [x, o] of this.m) if (t - o.at > VDC.ttlMs) this.m.delete(x);
    let tot = 0; for (const o of this.m.values()) tot += o.bytes;
    while (this.m.size > VDC.max || (tot > VDC.maxBytes && this.m.size > 1)) { const [x, o] = this.m.entries().next().value; this.m.delete(x); tot -= o.bytes; }
    return c;
  }
}
const sharedVd = new VdCache();
async function dataRoute(q, ctx, vals) {
  if (ctx.pageUp && !ctx.pageUp()) return { code: 200, json: { ok: false, why: 'busy', msg: '서버 앱 준비 중' } };
  const isOld = e => /없음/.test(String(e?.message || e || '')) && /vd(Man|Raw)/.test(String(e?.message || e || ''));
  if (!q.k) {
    let r;
    try { r = await ctx.bridge.call('vdMan', { mt: typeof q.t === 'string' && /^[0-9A-Z]{6}$/.test(q.t) ? q.t : '' }, 20e3); } catch (e) { return isOld(e) ? bad(404, 'old', 'not found') : { code: 200, json: { ok: false, why: 'busy', msg: '서버 앱 응답 없음' } }; }
    if (!plain(r) || !r.vd) return bad(404, 'old', 'not found');
    const ks = Array.isArray(r.ks) ? r.ks : null;
    if (ks) { // 한 번 더 거름 (페이지가 실수해도 허용 목록 밖은 안 보임)
      const keep = ks.map((k, i) => (viewKeyOk(k) ? i : -1)).filter(i => i >= 0), pick = a => (Array.isArray(a) ? keep.map(i => a[i]) : a);
      return { code: 200, json: { ok: true, vd: 1, op: 'M', mt: String(r.mt || ''), ks: pick(ks), tg: pick(r.tg), sz: pick(r.sz), big: pick(r.big), sec: pick(r.sec), at: +r.at || Date.now() } };
    }
    return { code: 200, json: { ok: true, vd: 1, op: 'M', same: r.same ? 1 : 0, mt: String(r.mt || '') } };
  }
  const k = String(q.k), tag = String(q.h || ''), i = Number(q.i ?? 0);
  if (!viewKeyOk(k)) return bad(400, 'mismatch', '그 기록은 못 보내요');
  if (!Number.isInteger(i) || i < 0 || i >= 2000) return bad(400, 'mismatch', '조각 번호가 틀려요');
  const C = ctx.vdCache || sharedVd;
  let c = /^[0-9A-Z]{6}$/.test(tag) ? C.get(k, tag) : null;
  if (!c) {
    if (i > 0) return { code: 200, json: { ok: false, why: 'need', k } };
    let r;
    try { r = await ctx.bridge.call('vdRaw', { k }, 30e3); } catch (e) { return isOld(e) ? bad(404, 'old', 'not found') : { code: 200, json: { ok: false, why: 'busy', msg: '서버 앱 응답 없음' } }; }
    if (plain(r) && r.wait) return { code: 200, json: { ok: false, why: 'busy', k } };
    if (!plain(r) || typeof r.raw !== 'string' || !/^[0-9A-Z]{6}$/.test(String(r.tag || ''))) return { code: 200, json: { ok: false, why: String(r?.err || 'gone').slice(0, 12), k } };
    const sv = (vals || []).filter(v => typeof v === 'string' && v.length >= 8);
    if (sv.some(v => r.raw.includes(v))) { try { ctx.log?.(`폰 기록 보기: ${k} 에 키가 섞여 있어 안 보냄`); } catch { /* 기록만 */ } return { code: 200, json: { ok: false, why: 'mismatch', k, msg: '키가 섞여 있어 멈췄어요' } }; }
    c = C.put(k, r.raw, String(r.tag), +r.rows || 0);
  }
  if (i >= c.n) return { code: 200, json: { ok: false, why: 'need', k } };
  return { code: 200, json: { ok: true, k, tag: c.tag, h: c.h, i, n: c.n, enc: 'gz', z: c.z, rows: c.rows, b: c.parts[i] } };
}

// 🧾 v228.x 서버 디스크에 남긴 기록 사본 (설치 전 보관 /var/lib/pt-srv-old/<ts>/*.json · 켜기 전 /var/lib/pt-srv/preimport-*.json)
//  → [{ kind:'old'|'pre', at, name, data:{journal,lessons,outcomes,aicost} }] · 키 값이 섞인 파일은 뺌 · 큰 것은 maxBytes 까지
export const RC_PRE = 'KRW-ZZRC';
export const OLD_KEYS = ['journal', 'lessons', 'outcomes', 'aicost'];
// 보관본 목록 지문 (이름·크기·시각만 · 내용은 안 읽음) → 같으면 앱에 다시 안 보냄
export function oldRecSig({ oldDir = '/var/lib/pt-srv-old', lib = '', keepDirs = 2 } = {}) {
  const out = [];
  const st = f => { try { const x = statSync(f); return `${x.size}:${Math.round(x.mtimeMs)}`; } catch { return '-'; } };
  let dirs = []; try { dirs = readdirSync(oldDir).filter(d => /^\d{8,16}$/.test(d)).sort((a, b) => +b - +a).slice(0, keepDirs); } catch { dirs = []; }
  for (const d of dirs) { let fs = []; try { fs = readdirSync(path.join(oldDir, d)).filter(f => f.endsWith('.json')).sort(); } catch { fs = []; } for (const f of fs) out.push(`${d}/${f}@${st(path.join(oldDir, d, f))}`); }
  if (lib) { let fs = []; try { fs = readdirSync(lib).filter(f => /^preimport-\d{10,16}\.json$/.test(f)).sort(); } catch { fs = []; } for (const f of fs) out.push(`${f}@${st(path.join(lib, f))}`); }
  return out.join('|');
}
const oldRank = f => (f === 'live.json' ? 0 : f === 'mirror.json' ? 1 : /^preimport-/.test(f) ? 2 : 3);
export function readOldRecs({ oldDir = '/var/lib/pt-srv-old', lib = '', vals = [], maxBytes = 32 << 20, keepDirs = 2 } = {}) {
  const out = []; let tot = 0;
  const sv = (vals || []).filter(v => typeof v === 'string' && v.length >= 8);
  const take = (file, name, kind, at0) => {
    let st; try { st = statSync(file); } catch { return; }
    if (!st.isFile() || st.size > 48 << 20 || tot + st.size > maxBytes) return;
    let raw; try { raw = readFileSync(file, 'utf8'); } catch { return; }
    if (sv.some(v => raw.includes(v))) return;
    let o; try { o = JSON.parse(raw); } catch { return; }
    if (!plain(o) || !plain(o.data)) return;
    const data = {}; let n = 0;
    for (const k of OLD_KEYS) { const v = o.data[k]; if (typeof v === 'string') { data[k] = v; n++; } else if (v != null && typeof v === 'object') { data[k] = JSON.stringify(v); n++; } }
    if (!n) return;
    tot += st.size;
    out.push({ kind: o.kind === 'pre' || kind === 'pre' ? 'pre' : 'old', at: +o.at || at0 || Math.round(st.mtimeMs), name, data });
  };
  let dirs = []; try { dirs = readdirSync(oldDir).filter(d => /^\d{8,16}$/.test(d)).sort((a, b) => +b - +a).slice(0, keepDirs); } catch { dirs = []; }
  for (const d of dirs) {
    let fs = []; try { fs = readdirSync(path.join(oldDir, d)).filter(f => /^[A-Za-z0-9._-]{1,80}\.json$/.test(f)).sort((a, b) => oldRank(a) - oldRank(b) || (a < b ? 1 : a > b ? -1 : 0)).slice(0, 30); } catch { fs = []; } // 지금 기록(live)·거울·켜기 전 먼저 (자동 백업 사본이 많아도 안 밀려남)
    for (const f of fs) take(path.join(oldDir, d, f), `${d}/${f}`, /^preimport-/.test(f) ? 'pre' : 'old', (+d < 1e11 ? +d * 1000 : +d));
  }
  if (lib) { let fs = []; try { fs = readdirSync(lib).filter(f => /^preimport-\d{10,16}\.json$/.test(f)).sort().slice(-3); } catch { fs = []; } for (const f of fs) take(path.join(lib, f), f, 'pre', 0); }
  return out;
}

// 기록(journal) 중 since 뒤 것만 (200개까지 · 새것 먼저든 나중이든 시간으로)
export function journalSince(raw, since = 0, max = 200) {
  let a; try { a = JSON.parse(raw || '[]'); } catch { return []; }
  if (!Array.isArray(a)) return [];
  const t = x => (plain(x) ? Date.parse(x.at) || +x.at || +x.t || 0 : 0);
  return a.filter(x => t(x) > since).sort((x, y) => t(x) - t(y)).slice(-max);
}

// ☁️ v228.3 대화 기록 줄 (since 뒤 · 시각순 · 마지막 max 줄 · 글은 600자까지)
export function consoleSince(raw, since = 0, max = 400) {
  let a; try { a = JSON.parse(raw || '[]'); } catch { return []; }
  if (!Array.isArray(a)) return [];
  return a.filter(x => plain(x) && typeof x.who === 'string' && typeof x.text === 'string' && +x.t > since)
    .map(x => ({ who: x.who.slice(0, 16), t: +x.t, text: x.text.slice(0, 600) })).sort((x, y) => x.t - y.t).slice(-max);
}

const qOf = full => Object.fromEntries(new URLSearchParams(full.includes('?') ? full.slice(full.indexOf('?') + 1) : ''));
const bad = (code, why, msg) => ({ code, json: { ok: false, why, msg } });

// 제어 API: {method, path, body, headers} → {code, json} · GET /stream 은 {code:200, stream:q} (runner 가 hub.attach)
// ctx = { bridge, mode (ModeCtl), hub, cids (CidCache), up(), reload(force), update(), keys(), newVer(), values, token, tg(), hasKeys(),
//         extra(): 상태에 붙일 것 { audit, reboot, mem }, mirror, pageUp() }
export async function handle(req, ctx) {
  const full = String(req.path || '');
  const path = full.split('?')[0];
  const h = req.headers || {};
  const vals = ctx.values || [];
  const safe = s => redactValues(String(s?.message || s || ''), vals).slice(0, 200);
  // 같은 서버의 다른 프로그램·크롬 속 웹 페이지가 함부로 못 부르게: 비밀 토큰(Caddy·pt-keys 만 앎) · 토큰 파일이 없으면 다 거절
  if (typeof ctx.token === 'string' ? (ctx.token.length < 16 || h['x-pt-srv'] !== ctx.token) : (ctx.token && h['x-pt-srv'] !== ctx.token)) return { code: 403, json: { ok: false, msg: 'forbidden' } };
  const M = ctx.mode || null;
  const q = qOf(full);
  let b = null;
  if (req.method === 'POST') {
    if (!/^application\/json\b/i.test(String(h['content-type'] || ''))) return bad(415, 'mismatch', 'JSON 만');
    try { b = JSON.parse(req.body || '{}'); } catch { return bad(400, 'mismatch', 'JSON 아님'); }
    if (!plain(b)) return bad(400, 'mismatch', 'JSON 아님');
  }
  const G = req.method === 'GET', P = req.method === 'POST';
  try {
    if (G && path === '/ping') return { code: 200, json: { ok: true, at: Date.now() } };
    if (G && path === '/stream') return ctx.hub ? { code: 200, stream: q } : bad(404, 'old', 'not found');
    if (G && path === '/status') {
      const extra = { v: SRV_VER, up: ctx.up?.() ?? 0, newVer: ctx.newVer?.() || '' };
      if (M) extra.mode = M.summary();
      if (typeof ctx.tg === 'function') extra.tg = !!ctx.tg(); // 텔레그램이 있나 (참/거짓만)
      if (typeof ctx.hasKeys === 'function') extra.keys = !!ctx.hasKeys();
      if (typeof ctx.toss === 'function') extra.toss = !!ctx.toss(); // 🔑 v228 토스 키가 서버에 있나 (참/거짓만 · 값·길이 없음)
      if (ctx.hub) extra.streams = ctx.hub.size;
      Object.assign(extra, ctx.extra?.() || {});
      let tm = null;
      const slow = new Promise(ok => { tm = setTimeout(() => ok('slow'), ctx.statusMs ?? 5e3); tm.unref?.(); });
      const st = await Promise.race([ctx.bridge.status(), slow]).catch(e => ({ __err: e })).finally(() => clearTimeout(tm));
      if (st === 'slow') return { code: 200, json: { ok: false, ...extra, err: '앱 느림 (답이 늦어요)' } };
      if (st?.__err) return { code: 200, json: { ok: false, ...extra, err: safe(st.__err) } };
      if (!st) return { code: 200, json: { ok: false, ...extra, err: '앱 준비 중' } };
      const out = sanitizeStatus(st, vals);
      if (typeof out.mode === 'string') out.tradeMode = out.mode; // v226 의 live/paper 는 tradeMode 로 (mode 는 ☁️ 서버 모드 칸)
      if (Number.isFinite(+ctx.proto?.())) out.proto = +ctx.proto();
      return { code: 200, json: { ...out, ok: out.ok !== false, ...extra } };
    }
    // 🔑 v228.174 카드 '토스 확인': 토스에 조회만 (토큰·계좌·잔고) · 키·토큰 값은 절대 안 나감 · 주문 길은 HTTP 에 없음 (서버 앱 크롬 안 __ptToss 만)
    if (G && path === '/toss') {
      if (typeof ctx.tossCheck !== 'function') return bad(404, 'old', 'not found');
      const r = await ctx.tossCheck();
      return { code: 200, json: { ok: true, toss: JSON.parse(redactValues(JSON.stringify(r ?? null), vals)) } };
    }
    if (G && path === '/mode') {
      if (!M) return bad(404, 'old', 'not found');
      const s = M.summary();
      return { code: 200, json: { ok: true, mode: s.on ? 'on' : 'off', ...s } };
    }
    if (M && P && path.startsWith('/mode/')) {
      // ☁️ v228 srv-5.1: 끄기 = /mode/off 하나 (서버가 전부 팔고 끔 · 바로 답함) · /mode/freeze · /migr/list · /migr/get 없음
      const r = path === '/mode/prep' ? await M.prep(b) : path === '/mode/on' ? await M.commitOn(b) : path === '/mode/off' ? await M.off(b) : path === '/mode/abort' ? await M.abort(b) : null;
      if (!r) return bad(404, 'old', 'not found');
      return { code: 200, json: r };
    }
    if (M && P && path === '/migr/put') return { code: 200, json: await M.put(b) };
    if (M && G && path === '/migr/have') return { code: 200, json: M.have(q) };
    if (M && G && path === '/mode/records') return { code: 200, json: await M.records(q) };
    if (G && path === '/settings') {
      let raw = null;
      if (!ctx.pageUp || ctx.pageUp()) raw = await ctx.bridge.read?.('settings').catch(() => null);
      if (typeof raw !== 'string') raw = ctx.mirror?.get('settings') ?? null;
      if (typeof raw !== 'string') return bad(200, 'busy', '서버 앱 준비 중');
      let s; try { s = JSON.parse(raw); } catch { s = null; }
      if (!plain(s)) return bad(200, 'busy', '설정을 못 읽었어요');
      const clean = sanitizeStatus(s, vals);
      for (const k of ['relayIP', 'srvMode', 'srvScope', 'srvPolAt', 'srvOn']) delete clean[k];
      return { code: 200, json: { ok: true, s: clean, h: fnv2(JSON.stringify(clean)) } };
    }
    if (G && path === '/data') return await dataRoute(q, ctx, vals);
    if (G && path === '/journal') {
      let raw = null;
      if (!ctx.pageUp || ctx.pageUp()) raw = await ctx.bridge.read?.('journal').catch(() => null);
      if (typeof raw !== 'string') raw = ctx.mirror?.get('journal') ?? null;
      const list = journalSince(raw, Math.max(0, +q.since || 0)).map(x => sanitizeStatus(x, vals));
      return { code: 200, json: { ok: true, list } };
    }
    // ☁️ v228.3 끊긴 동안 회의 기록: 서버 앱 대화 기록에서 since 뒤의 줄 (말 글·직원·시각만 · 키는 가림)
    if (G && path === '/console') {
      let raw = null;
      if (!ctx.pageUp || ctx.pageUp()) raw = await ctx.bridge.read?.('console').catch(() => null);
      const list = consoleSince(raw, Math.max(0, +q.since || 0)).map(x => ({ who: x.who, t: x.t, text: redactValues(x.text, vals) }));
      return { code: 200, json: { ok: typeof raw === 'string', list } };
    }
    if (P && path === '/cmd') {
      const c = parseCmd(b);
      if (c.err) return bad(400, 'mismatch', c.err);
      if (LOCAL_CMDS.has(c.cmd)) {
        if (h['x-forwarded-for'] || h.via) return bad(403, 'mode', '서버 안에서만');
        if (c.cmd === 'hold') { // 🔧 v228 3회차: pt-srv-stop 이 끄기 전에 새 매수를 멈추고 다시 확인
          const r = typeof ctx.hold === 'function' ? await ctx.hold(!!c.arg?.on).catch(e => ({ ok: false, msg: safe(e) })) : { ok: false, msg: '지원 안 함' };
          return { code: 200, json: { ok: r?.ok === true, idle: r?.idle === true, msg: safe(r?.msg || '') } };
        }
        if (c.cmd === 'flatchk') {
          const r = M && typeof M.verifyFlat === 'function' ? await M.verifyFlat().catch(e => ({ ok: false, msg: safe(e) })) : { ok: false, msg: '지원 안 함' };
          return { code: 200, json: { ok: r?.ok === true, held: (Array.isArray(r?.held) ? r.held : []).filter(m => typeof m === 'string' && MKT.test(m)).slice(0, 20), msg: safe(r?.msg || '') } };
        }
        return { code: 200, json: { ok: true, msg: safe(await ctx.keys()) } };
      }
      const exec = async () => {
        try {
          if (c.cmd === 'reload') return { ok: true, msg: safe(await ctx.reload(false)) };
          if (c.cmd === 'update') return { ok: true, msg: safe(await ctx.update()) };
          if (c.cmd === 'ackAudit') ctx.ackAudit?.(c.arg.m);
          if (c.cmd === 'ackAudit' && c.arg.m.startsWith(RC_PRE)) { try { await ctx.recPrep?.(); } catch { /* 보관본 없이 찾기 */ } } // 🧾 v228.x 서버 디스크 보관본을 앱에 먼저
          const buys = BUY_CMDS.has(c.cmd) && !(c.cmd === 'auto' && c.arg?.on === false);
          if (M && (buys || TRADE_CMDS.has(c.cmd))) {
            if (!M.shouldTrade() && !(c.cmd === 'extsell' && typeof M.bookFix === 'function' && M.bookFix())) return { ok: false, why: 'mode', msg: '☁️ 서버 모드가 꺼져 있어요' }; // 🔧 z3회차: 강제 꺼짐 뒤 🆘 매도 → 장부만 맞춤
            if (M.m.phase !== 'idle' && buys) return { ok: false, why: 'busy', msg: '전환 중이라 잠시 뒤 다시' };
          }
          const r = await ctx.bridge.cmd(c.cmd, c.arg ?? null);
          return { ok: r?.ok !== false, msg: safe(r?.msg || ''), ...(plain(r?.run) ? { run: r.run } : {}), ...(r?.ok === false && r?.why ? { why: String(r.why).slice(0, 20) } : {}) };
        } catch (e) { return { ok: false, why: 'busy', msg: safe(e) }; }
      };
      const r = ctx.cids ? await ctx.cids.run(c.cid, exec) : await exec();
      if (c.cid && ctx.hub && !r.dup) ctx.hub.push('ack', { cid: c.cid, ok: r.ok, msg: r.msg, ...(r.run ? { run: r.run } : {}) });
      return { code: 200, json: { ...r, ...(c.cid ? { cid: c.cid } : {}) } };
    }
  } catch (e) { return { code: 500, json: { ok: false, why: 'busy', msg: String(e?.code || e?.message || 'error').slice(0, 80) } }; }
  return bad(404, 'old', 'not found');
}

// 요청 본문 읽기 (64KB 넘으면 거절)
export function readBody(req, limit = BODY_MAX) {
  return new Promise((ok, no) => {
    let n = 0; const parts = [];
    req.on('data', c => { n += c.length; if (n <= limit) parts.push(c); }); // 넘치면 버리며 끝까지 읽고 413
    req.on('end', () => n > limit ? no(Object.assign(new Error('too large'), { code: 413 })) : ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', no);
  });
}

// 🐍 v228.189 파이썬봇 상태 쪽지 읽기 (다른 사용자가 쓴 파일이라 조심: 보통 파일만 · 링크 안 따라감 · 4KB 까지 · 숫자·참거짓 칸만 골라 넘김)
//  → '{"none":1}' 파일 없음(봇 안 깔림) · '{"err":1}' 이상한 파일
export function botRead(file) {
  let fd = -1;
  try {
    fd = openSync(file, FC.O_RDONLY | FC.O_NOFOLLOW | FC.O_NONBLOCK);
    const st = fstatSync(fd); if (!st.isFile() || st.size > 4096) return '{"err":1}';
    const j = JSON.parse(readFileSync(fd, 'utf8')), n = v => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
    if (!j || typeof j !== 'object' || !n(j.at)) return '{"err":1}';
    return JSON.stringify({ at: n(j.at), bad: n(j.bad), kr: j.kr === true, rows: n(j.rows), newAt: n(j.newAt), safe: n(j.safe), rep: { kr_close: n(j.rep?.kr_close), us_close: n(j.rep?.us_close), daily: n(j.rep?.daily) }, prop: { n: n(j.prop?.n), at: n(j.prop?.at) } });
  } catch (e) { return e?.code === 'ENOENT' ? '{"none":1}' : '{"err":1}'; } finally { if (fd >= 0) { try { closeSync(fd); } catch { /* 이미 */ } } }
}
